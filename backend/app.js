import express from "express";
import cookieParser from "cookie-parser";
import "dotenv/config";
import cors from "cors";
import path from "path";
import currencyRoutes from "./routes/currency-routes.js";
import { fileURLToPath } from "url";
import { configureSearchIndex } from "./integrations/search-adapter.js";

import productRoutes from "./routes/product-routes.js";
import authRoutes from "./routes/auth-routes.js";
import adminRoutes from "./routes/admin-routes.js";
import orderRoutes from "./routes/order-routes.js";
import searchRoutes from "./routes/search-routes.js";
import checkoutRoutes from "./routes/checkout-routes.js";
import shippingRoutes from "./routes/shipping-routes.js";
import webhookRoutes from "./routes/webhook-routes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;

const app = express();

const allowedOrigins = [process.env.FRONTEND_URL || "http://localhost:5173"];

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  }),
);

app.use(cookieParser());

app.use((req, res, next) => {
  console.log("[INCOMING REQUEST]", req.method, req.originalUrl);
  next();
});

app.use("/api/stripe/webhook", webhookRoutes);
app.use(express.json());

app.use(express.static(path.join(__dirname, "public")));

app.use("/api/products", (req, res, next) => {
  console.log("[APP] Products request:", req.method, req.originalUrl);
  next();
});

app.use("/api", productRoutes);

app.use("/api/auth", authRoutes);
app.use("/api", adminRoutes);
app.use("/api", orderRoutes);
app.use("/api/currency", currencyRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/shipping", shippingRoutes);

app.use("/api", (req, res) => {
  res.status(404).json({
    error: "API route not found",
    path: req.originalUrl,
    method: req.method,
  });
});

app.use((err, req, res, next) => {
  console.error(`${req.method} ${req.originalUrl} failed: ${err.message}`);

  const status = err.status || 500;

  let message = "Ett oväntat serverfel inträffade. Försök igen senare.";

  if (status === 400) {
    message = err.message;
  } else if (status === 502 || status === 503 || err.name === "TimeoutError") {
    message = "Tjänsten är tillfälligt otillgänglig. Försök igen senare.";
  }

  res.status(status).json({
    error: message,
  });
});

app.use(express.static(path.join(__dirname, "../frontend/dist")));

app.use((req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/dist/index.html"));
});

async function startServer() {
  try {
    await configureSearchIndex();
    console.log("Algolia search index configured.");
  } catch (error) {
    console.error("Failed to configure Algolia search:", error.message);
    console.log("Starting server without Algolia configuration.");
  }

  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

startServer();
