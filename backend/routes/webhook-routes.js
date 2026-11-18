import express, { Router } from "express";
import pool from "../db.js";
import { verifyWebhook } from "../integrations/payment-adapter.js";
import { indexProducts } from "../integrations/search-adapter.js";
import { sendEmail } from "../integrations/email-adapter.js";
import { orderConfirmation } from "../lib/orderConfirmation.js";

const router = Router();

router.post(
  "/",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];

    if (typeof signature !== "string") {
      return res.status(400).send("Stripe-signatur saknas.");
    }

    let event;

    try {
      event = verifyWebhook(req.body, signature);
    } catch (error) {
      console.error("Webhook signature verification failed:", error);
      return res.status(400).send("Ogiltig stripe-signatur.");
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
          return res.status(400).send("Order-ID saknas");
        }

        const connection = await pool.getConnection();
        const updatedProductIds = [];

        let orderWasJustPaid = false;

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

            orderWasJustPaid = true;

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
              updatedProductIds.push(item.product_id);
            }
          }

          await connection.commit();
        } catch (error) {
          await connection.rollback();
          console.error("Could not process paid order:", error);

          return res.status(500).send("Kunde inte behandla ordern.");
        } finally {
          connection.release();
        }

        if (updatedProductIds.length > 0) {
          try {
            const uniqueProductIds = [...new Set(updatedProductIds)];
            const placeholders = uniqueProductIds.map(() => "?").join(",");

            const [products] = await pool.query(
              `SELECT id, sku, name, category, price, stock, description, image_url
       FROM products
       WHERE id IN (${placeholders})`,
              uniqueProductIds,
            );

            await indexProducts(products);
          } catch (error) {
            console.error("[WEBHOOK] Could not update Algolia index:", error);
          }
        }

        if (orderWasJustPaid) {
          try {
            const [orderItems] = await pool.query(
              `SELECT
        o.id,
        o.customer_name,
        o.customer_email,
        o.shipping_cost,
        oi.product_id,
        oi.quantity,
        oi.price,
        COALESCE(p.name, CONCAT('Produkt #', oi.product_id)) AS product_name
      FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN products p ON p.id = oi.product_id
      WHERE o.id = ?
      ORDER BY oi.id`,
              [orderId],
            );

            if (orderItems.length === 0) {
              throw new Error(`No order items found for order ${orderId}`);
            }

            const order = {
              id: orderItems[0].id,
              name: orderItems[0].customer_name,
              email: orderItems[0].customer_email,
              shippingCost: Number(orderItems[0].shipping_cost),
              items: orderItems.map((item) => ({
                title: item.product_name,
                quantity: Number(item.quantity),
                price: Number(item.price),
              })),
            };

            const emailContent = orderConfirmation(order);

            await sendEmail({
              ...emailContent,
              orderId,
            });

            console.log("[WEBHOOK] Confirmation email sent:", orderId);
          } catch (error) {
            console.error(
              "[WEBHOOK] Could not send confirmation email:",
              error,
            );
          }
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
