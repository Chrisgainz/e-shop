import { Router } from "express";
import { z } from "zod";
import { searchQuerySchema } from "../schemas/search-schemas.js";
import { searchProducts } from "../integrations/search-adapter.js";

const router = Router();

router.get("/", async (req, res) => {
  const result = searchQuerySchema.safeParse(req.query);

  if (!result.success) {
    return res.status(400).json({
      error: "Invalid search parameters",
      details: z.prettifyError(result.error),
    });
  }

  try {
    const { q, category, inStock, page, pageSize, sortBy } = result.data;

    const searchResult = await searchProducts(
      q,
      page,
      pageSize,
      {
        category,
        inStock,
      },
      sortBy,
    );

    return res.json(searchResult);
  } catch (error) {
    console.error("Product search failed:", error);

    return res.status(502).json({
      error: "Product search is temporarily unavailable. Please try again.",
    });
  }
});

export default router;
