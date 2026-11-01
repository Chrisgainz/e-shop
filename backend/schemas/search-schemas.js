import { z } from "zod";

export const searchQuerySchema = z.object({
  q: z.string().trim().max(100).default(""),
  category: z.string().max(100).optional(),
  inStock: z.stringbool().optional(),
  sortBy: z
    .enum(["relevance", "price_asc", "price_desc", "name_asc"])
    .default("relevance"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

export const algoliaProductSchema = z.object({
  id: z.number().int(),
  sku: z.string(),
  name: z.string(),
  category: z.string(),
  price: z.number(),
  stock: z.number(),
  description: z.string(),
  image_url: z.string(),
});