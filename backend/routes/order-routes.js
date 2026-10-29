import express from "express";
import pool from "../db.js";

const router = express.Router();

router.get("/orders/status", async (req, res) => {
  try {
    const { session_id } = req.query;

    if (!session_id) {
      return res.status(400).json({
        error: "Missing Stripe session ID",
      });
    }

    const [rows] = await pool.query(
      "SELECT status FROM orders WHERE stripe_session_id = ?",
      [session_id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        error: "Order not found",
      });
    }

    res.json({ status: rows[0].status });
  } catch (error) {
    console.error("Error checking order status:", error);

    res.status(500).json({
      error: "Failed to check order status",
    });
  }
});

router.post("/orders", async (req, res) => {
  try {
    const { cart, customer } = req.body;

    if (!cart || !Array.isArray(cart) || cart.length === 0) {
      return res.status(400).json({ error: "Cart is empty" });
    }

    const [result] = await pool.query(
      "INSERT INTO orders (customer_name, customer_email, customer_address) VALUES (?, ?, ?)",
      [customer.name, customer.email, customer.address],
    );
    const orderId = result.insertId;

    for (const item of cart) {
      await pool.query(
        "INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)",
        [orderId, item.id, 1, item.price],
      );
    }

    res.status(201).json({ message: "Order created", orderId });
  } catch (error) {
    console.error("Error creating order:", error);
    res.status(500).json({ error: "Failed to create order" });
  }
});

export default router;
