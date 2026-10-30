import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import path from "path";
import currencyRoutes from "./routes/currency-routes.js";
import { fileURLToPath } from "url";

import productRoutes from "./routes/product-routes.js";
import adminRoutes from "./routes/admin-routes.js";
import orderRoutes from "./routes/order-routes.js";
import searchRoutes from "./routes/search-routes.js";
import checkoutRoutes from "./routes/checkout-routes.js";
import shippingRoutes from "./routes/shipping-routes.js";
import webhookRoutes from "./routes/webhook-routes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();

app.use(cors());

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

  res.status(500).json({
    error: "Something went wrong",
  });
});

app.use(express.static(path.join(__dirname, "../frontend/dist")));

app.use((req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/dist/index.html"));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
