import { Router } from "express";
import { z } from "zod";
import pool from "../db.js";
import {
  SHIPPING_METHODS,
  getDeliveryEstimate,
  getServicePoints,
  getShippingLabel,
  getShippingPrice,
  postalCodeSchema,
} from "../integrations/shipping-adapter.js";

const router = Router();

const Address = {
  postalCode: postalCodeSchema,
  streetName: z.string().trim().min(1).max(100).optional(),
  streetNumber: z.string().trim().min(1).max(10).optional(),
};

const OptionsBody = z.object({
  items: z
    .array(
      z.object({
        sku: z.string().min(1),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1),
});

const ServicePointsQuery = z.object({
  method: z.enum(["service_point", "parcel_locker"]),
  ...Address,
});

const EstimateQuery = z.object({
  method: z.enum(SHIPPING_METHODS),
  servicePointId: z
    .string()
    .regex(/^\d{1,20}$/)
    .optional(),
  ...Address,
});

router.post("/options", async (req, res) => {
  const body = OptionsBody.safeParse(req.body);

  if (!body.success) {
    return res.status(400).json({
      error: "Invalid cart",
      details: z.prettifyError(body.error),
    });
  }

  try {
    const skus = [...new Set(body.data.items.map((item) => item.sku))];

    const [products] = await pool.query(
      "SELECT sku, price FROM products WHERE sku IN (?)",
      [skus],
    );

    const prices = new Map(
      products.map((product) => [product.sku, Number(product.price)]),
    );

    let subtotalOre = 0;

    for (const item of body.data.items) {
      if (!prices.has(item.sku)) {
        return res
          .status(400)
          .json({ error: `Product not found: ${item.sku}` });
      }

      subtotalOre += Math.round(prices.get(item.sku) * 100) * item.quantity;
    }

    const methods = [];

    for (const method of SHIPPING_METHODS) {
      const priceOre = await getShippingPrice(method, subtotalOre);

      methods.push({
        method,
        label: getShippingLabel(method),
        price: priceOre / 100,
      });
    }

    return res.json({ subtotal: subtotalOre / 100, methods });
  } catch (error) {
    console.error("Could not calculate shipping options:", error);

    return res
      .status(500)
      .json({ error: "Could not calculate shipping options" });
  }
});

router.get("/service-points", async (req, res) => {
  const query = ServicePointsQuery.safeParse(req.query);

  if (!query.success) {
    return res.status(400).json({
      error: "Invalid request",
      details: z.prettifyError(query.error),
    });
  }

  const { method, ...address } = query.data;

  try {
    const servicePoints = await getServicePoints(method, address);

    return res.json({ servicePoints });
  } catch (error) {
    console.error("Could not fetch service points:", error.message);

    return res.status(502).json({
      error: "Pickup locations are not available right now",
    });
  }
});

router.get("/estimate", async (req, res) => {
  const query = EstimateQuery.safeParse(req.query);

  if (!query.success) {
    return res.status(400).json({
      error: "Invalid request",
      details: z.prettifyError(query.error),
    });
  }

  const { method, ...address } = query.data;

  const estimatedDelivery = await getDeliveryEstimate(method, address);

  return res.json({ estimatedDelivery });
});

export default router;
