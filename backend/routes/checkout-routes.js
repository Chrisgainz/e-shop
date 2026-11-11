import { Router } from "express";
import { z } from "zod";
import pool from "../db.js";
import { optionalAuth } from "../middleware/auth-middleware.js";
import { createEmbeddedCheckout } from "../integrations/payment-adapter.js";
import {
  SHIPPING_METHODS,
  getShippingLabel,
  getShippingPrice,
  postalCodeSchema,
  verifyServicePoint,
} from "../integrations/shipping-adapter.js";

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
    street: z.string().trim().min(1).max(100),
    streetNumber: z.string().trim().min(1).max(10),
    postalCode: postalCodeSchema,
    city: z.string().trim().min(1).max(100),
  }),
  shipping: z
    .object({
      method: z.enum(SHIPPING_METHODS),
      servicePointId: z
        .string()
        .regex(/^\d{1,20}$/)
        .optional(),
    })
    .refine(
      (shipping) =>
        shipping.method === "home_delivery" || shipping.servicePointId,
      { message: "A pickup location is required" },
    ),
});

async function createOrder(cart, servicePoint, userId) {
  const combinedItems = new Map();

  for (const item of cart.items) {
    const currentQuantity = combinedItems.get(item.sku) || 0;
    const newQuantity = currentQuantity + item.quantity;

    if (newQuantity > 99) {
      throw Object.assign(
        new Error(`Maximum quantity exceeded for ${item.sku}`),
        { status: 400 },
      );
    }

    combinedItems.set(item.sku, newQuantity);
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const items = [];

    for (const [sku, quantity] of combinedItems) {
      const [products] = await connection.query(
        "SELECT id, name, price, sku, stock FROM products WHERE sku = ? FOR UPDATE",
        [sku],
      );

      if (products.length === 0) {
        throw Object.assign(new Error(`Product not found: ${sku}`), {
          status: 400,
        });
      }

      const product = products[0];

      if (product.stock < quantity) {
        throw Object.assign(new Error(`Not enough stock for ${product.name}`), {
          status: 400,
        });
      }

      items.push({
        id: product.id,
        name: product.name,
        price: Number(product.price),
        quantity,
      });
    }

    const subtotalOre = items.reduce(
      (sum, item) => sum + Math.round(item.price * 100) * item.quantity,
      0,
    );

    const method = cart.shipping.method;
    const shippingOre = await getShippingPrice(method, subtotalOre);

    const { customer } = cart;
    const address = `${customer.street} ${customer.streetNumber}, ${customer.postalCode} ${customer.city}`;

    const [result] = await connection.query(
      `INSERT INTO orders
            (user_id, customer_name, customer_email, customer_address,
             customer_postal_code, customer_city,
             shipping_method, shipping_cost,
             service_point_id, service_point_country,
             service_point_name, service_point_address, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [
        userId,
        customer.name,
        customer.email,
        address,
        customer.postalCode,
        customer.city,
        method,
        shippingOre / 100,
        servicePoint?.id ?? null,
        servicePoint?.country ?? null,
        servicePoint?.name ?? null,
        servicePoint?.address ?? null,
      ],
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

    console.log("[ORDER] Created (pending):", orderId, items, {
      method,
      shippingOre,
    });

    return {
      orderId,
      items,
      shipping: {
        name: `Shipping - ${getShippingLabel(method)}`,
        amountOre: shippingOre,
      },
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

router.post("/embedded", optionalAuth, async (req, res) => {
  const cart = Cart.safeParse(req.body);

  if (!cart.success) {
    return res.status(400).json({
      error: "Invalid cart",
      details: z.prettifyError(cart.error),
    });
  }

  let servicePoint = null;

  if (cart.data.shipping.method !== "home_delivery") {
    try {
      servicePoint = await verifyServicePoint(
        cart.data.shipping.method,
        cart.data.shipping.servicePointId,
      );
    } catch (error) {
      return res.status(error.status || 500).json({ error: error.message });
    }
  }

  let order;

  try {
    order = await createOrder(cart.data, servicePoint, req.user?.id ?? null);
  } catch (error) {
    console.error("Could not create order:", error);

    return res.status(error.status || 500).json({
      error: error.status ? error.message : "Failed to create order",
    });
  }

  try {
    const checkout = await createEmbeddedCheckout(
      order.orderId,
      order.items,
      order.shipping,
    );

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
