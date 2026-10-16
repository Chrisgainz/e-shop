import { z } from "zod";

export const importedProductSchema = z.object({
  sku: z.string().trim().min(1, "Missing SKU"),
  name: z.string().trim().min(1, "Missing product name"),
  price: z.number().positive("Invalid price"),
  stock: z.number().int().nonnegative("Invalid stock"),
  ean: z
    .string()
    .regex(/^\d{13}$/, "EAN must contain 13 digits")
    .optional(),
  category: z.string().optional(),
  variants: z.array(z.string()),
  updatedAt: z.string().optional(),
});
