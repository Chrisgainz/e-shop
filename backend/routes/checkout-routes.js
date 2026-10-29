import { Router } from "express";
import { z } from "zod";
import pool from "../db.js";
import { createEmbeddedCheckout } from "../integrations/payment-adapter.js";

const router = Router();

const Cart = z.object({
  items: z
    .array(
      z.object({
        sku: z.string().min(1),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1),
  customer: z.object({
    name: z.string().min(1),
    email: z.string().email(),
    address: z.string().min(1),
  }),
});

async function createOrder(cart) {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const items = [];

    for (const item of cart.items) {
      const [products] = await connection.query(
        "SELECT id, name, price, sku, stock FROM products WHERE sku = ? FOR UPDATE",
        [item.sku],
      );

      if (products.length === 0) {
        throw Object.assign(new Error(`Product not found: ${item.sku}`), {
          status: 400,
        });
      }

      const product = products[0];

      if (product.stock < item.quantity) {
        throw Object.assign(new Error(`Not enough stock for ${product.name}`), {
          status: 400,
        });
      }

      items.push({
        id: product.id,
        name: product.name,
        price: Number(product.price),
        quantity: item.quantity,
      });
    }

    const [result] = await connection.query(
      `INSERT INTO orders
            (customer_name, customer_email, customer_address, status)
            VALUES (?, ?, ?, 'pending')`,
      [cart.customer.name, cart.customer.email, cart.customer.address],
    );

    const orderId = result.insertId;

    for (const item of items) {
      await connection.query(
        `INSERT INTO order_items
                (order_id, product_id, quantity, price)
                VALUES (?, ?, ?, ?)`,
        [orderId, item.id, item.quantity, item.price],
      );
    }

    await connection.commit();

    console.log("[ORDER] Created (pending):", orderId, items);

    return { orderId, items };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

router.post("/embedded", async (req, res) => {
  const cart = Cart.safeParse(req.body);

  if (!cart.success) {
    return res.status(400).json({
      error: "Invalid cart",
      details: z.prettifyError(cart.error),
    });
  }

  let order;

  try {
    order = await createOrder(cart.data);
  } catch (error) {
    console.error("Could not create order:", error);

    return res.status(error.status || 500).json({
      error: error.status ? error.message : "Failed to create order",
    });
  }

  try {
    const checkout = await createEmbeddedCheckout(order.orderId, order.items);

    if (!checkout.clientSecret) {
      throw new Error("Stripe did not return a client secret");
    }

    await pool.query("UPDATE orders SET stripe_session_id = ? WHERE id = ?", [
      checkout.sessionId,
      order.orderId,
    ]);

    return res.status(201).json({
      orderId: order.orderId,
      clientSecret: checkout.clientSecret,
    });
  } catch (error) {
    console.error("Could not create the Stripe Checkout Session:", error);

    return res.status(502).json({
      error: "The payment service is not responding. Try again later.",
    });
  }
});

export default router;
