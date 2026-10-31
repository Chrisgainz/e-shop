import { z } from "zod";

export const importedProductSchema = z.object({
  sku: z.string().trim().min(1, "Saknar SKU"),
  name: z.string().trim().min(1, "Saknar produktnamn"),
  price: z.number().positive("Ogiltigt pris"),
  stock: z.number().int().nonnegative("Ogiltigt lagersaldo"),
  ean: z
    .string()
    .regex(/^\d{13}$/, "EAN måste innehålla 13 siffror")
    .optional(),
  category: z.string().optional(),
  variants: z.array(z.string()),
  updatedAt: z.string().optional(),
});
