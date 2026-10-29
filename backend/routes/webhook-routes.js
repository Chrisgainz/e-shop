import express, { Router } from "express";
import pool from "../db.js";
import { verifyWebhook } from "../integrations/payment-adapter.js";

const router = Router();

router.post(
  "/",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];

    if (typeof signature !== "string") {
      return res.status(400).send("Missing Stripe-Signature");
    }

    let event;

    try {
      event = verifyWebhook(req.body, signature);
    } catch (error) {
      console.error("Webhook signature verification failed:", error);
      return res.status(400).send("Invalid signature");
    }

    console.log("[WEBHOOK] Event:", event.type, event.id);

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;

        if (session.payment_status !== "paid") break;

        const orderId = session.client_reference_id;

        if (!orderId) {
          console.error("Webhook session has no order ID");
          return res.status(400).send("Missing order ID");
        }

        const connection = await pool.getConnection();

        try {
          await connection.beginTransaction();

          const [orders] = await connection.query(
            "SELECT id, status FROM orders WHERE id = ? AND stripe_session_id = ? FOR UPDATE",
            [orderId, session.id],
          );

          if (orders.length === 0) {
            await connection.rollback();
            console.error("Order not found:", orderId);
            return res.status(200).json({ received: true });
          }

          if (orders[0].status === "pending") {
            await connection.query(
              "UPDATE orders SET status = 'paid' WHERE id = ? AND status = 'pending'",
              [orderId],
            );

            const [items] = await connection.query(
              `SELECT oi.product_id, oi.quantity
                         FROM order_items oi
                         WHERE oi.order_id = ?`,
              [orderId],
            );

            for (const item of items) {
              const [result] = await connection.query(
                `UPDATE products
                             SET stock = stock - ?
                             WHERE id = ? AND stock >= ?`,
                [item.quantity, item.product_id, item.quantity],
              );

              if (result.affectedRows !== 1) {
                throw new Error(
                  `Insufficient stock for product ${item.product_id}`,
                );
              }
            }
          }

          await connection.commit();
        } catch (error) {
          await connection.rollback();
          console.error("Could not process paid order:", error);

          return res.status(500).send("Could not process order");
        } finally {
          connection.release();
        }

        console.log("[WEBHOOK] Order paid:", orderId);
        break;
      }

      case "checkout.session.expired": {
        const session = event.data.object;
        const orderId = session.client_reference_id;

        if (orderId) {
          await pool.query(
            "UPDATE orders SET status = 'cancelled' WHERE id = ? AND status = 'pending'",
            [orderId],
          );

          console.log("[WEBHOOK] Order cancelled (session expired):", orderId);
        }

        break;
      }

      default:
        console.log("[WEBHOOK] Ignored event type:", event.type);
    }

    return res.json({ received: true });
  },
);

export default router;
