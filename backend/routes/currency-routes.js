import express from "express";
import { getRates } from "../integrations/currencyAdapter.js";

const router = express.Router();

router.get("/rates", async (req, res) => {
  const base = req.query.base ?? "SEK";

  try {
    const rates = await getRates(base);

    res.json(rates);
  } catch (error) {
    console.error(error);

    res.status(500).json({
      error: "Failed to fetch exchange rates",
    });
  }
});

export default router;
