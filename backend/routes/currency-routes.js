import express from "express";
import { getRates } from "../integrations/currencyAdapter.js";

const router = express.Router();

router.get("/rates", async (req, res, next) => {
  const base = req.query.base ?? "SEK";

  try {
    const rates = await getRates(base);

    res.json(rates);
  } catch (error) {
    next(error);
  }
});

export default router;
