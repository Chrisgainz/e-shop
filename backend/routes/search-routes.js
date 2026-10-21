import { Router } from "express";
import { z } from "zod";
import { searchProducts } from "../integrations/search-adapter.js";

const router = Router();


const SearchQuery = z.object({
  q: z.string().trim().max(100).default(""),
  category: z.string().max(100).optional(),
  inStock: z.stringbool().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});


router.get("/", async (req, res) => {
  const result = SearchQuery.safeParse(req.query);

  if (!result.success) {
    return res.status(400).json({
      error: "Invalid search parameters",
      details: z.prettifyError(result.error),
    });
  }

  try {
    const { q, category, inStock, page, pageSize } = result.data;

    const searchResult = await searchProducts(q, page, pageSize, {
      category,
      inStock,
    });

    res.json(searchResult);
  } catch (error) {
    console.error("Product search failed:", error);

    res.status(502).json({
      error: "Product search is temporarily unavailable. Please try again.",
    });
  }
});

export default router;
