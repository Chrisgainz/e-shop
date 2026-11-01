import Stripe from "stripe";

const SECRET_KEY = process.env.STRIPE_SECRET_KEY ?? "";
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "";
const CLIENT_URL = process.env.CLIENT_URL ?? "http://localhost:5173";

if (!SECRET_KEY) {
  throw new Error("Stripe is not configured. Set STRIPE_SECRET_KEY in .env");
}

const stripe = new Stripe(SECRET_KEY, {
  timeout: 10_000,
});

export async function createEmbeddedCheckout(orderId, items, shipping = null) {
  const lineItems = items.map((item) => ({
    price_data: {
      currency: "sek",
      product_data: {
        name: item.name,
      },
      unit_amount: Math.round(Number(item.price) * 100),
    },
    quantity: item.quantity,
  }));

  // Stripe rejects zero-amount line items, so free shipping adds no row.
  if (shipping && shipping.amountOre > 0) {
    lineItems.push({
      price_data: {
        currency: "sek",
        product_data: { name: shipping.name },
        unit_amount: shipping.amountOre,
      },
      quantity: 1,
    });
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    ui_mode: "embedded_page",
    locale: "sv",
    line_items: lineItems,
    client_reference_id: String(orderId),
    return_url: `${CLIENT_URL}/return?session_id={CHECKOUT_SESSION_ID}`,
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
  });

  return {
    sessionId: session.id,
    clientSecret: session.client_secret,
  };
}

export function verifyWebhook(rawBody, signature) {
  if (!WEBHOOK_SECRET) {
    throw new Error(
      "Stripe webhook is not configured. Set STRIPE_WEBHOOK_SECRET in .env",
    );
  }

  return stripe.webhooks.constructEvent(rawBody, signature, WEBHOOK_SECRET);
}
