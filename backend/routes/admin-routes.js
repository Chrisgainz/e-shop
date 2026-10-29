import express from "express";
import pool from "../db.js";
import { receiveImage } from "../middleware/upload-image.js";
import { getSupplierCatalog } from "../integrations/supplier-adapter.js";
import { importedProductSchema } from "../schemas/supplier-schemas.js";
import {
  indexProducts,
  removeProducts,
} from "../integrations/search-adapter.js";
import {
  uploadProductImage,
  removeProductImage,
} from "../integrations/storage-adapter.js";

const router = express.Router();

// Create product

router.post("/admin/products", async (req, res) => {
  try {
    const { sku, name, description, price, stock, ean, category, variants } =
      req.body;

    const [result] = await pool.query(
      "INSERT INTO products (sku, name, description, price, stock, ean, category, variants) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        sku,
        name,
        description,
        price,
        stock,
        ean || null,
        category || null,
        JSON.stringify(variants ?? []),
      ],
    );

    const product = {
      id: result.insertId,
      sku,
      name,
      description,
      price,
      stock,
      ean: ean || null,
      category: category || null,
      variants: JSON.stringify(variants ?? []),
    };

    let searchIndexUpdated = true;

    try {
      await indexProducts([product]);
    } catch (error) {
      searchIndexUpdated = false;
      console.error("Failed to index new product in Algolia:", error);
    }

    res.status(201).json({
      ...product,
      searchIndexUpdated,
      ...(searchIndexUpdated
        ? {}
        : {
            warning:
              "Product was saved, but the search index could not be updated.",
          }),
    });
  } catch (error) {
    console.error("Error adding product:", error);
    res.status(500).json({ error: "Failed to add product" });
  }
});

// Update product

router.put("/admin/products/:id", async (req, res) => {
  try {
    const { name, description, price, stock, ean, category, variants } =
      req.body;

    const [result] = await pool.query(
      "UPDATE products SET name = ?, description = ?, price = ?, stock = ?, ean = ?, category = ?, variants = ? WHERE id = ?",
      [
        name,
        description,
        price,
        stock,
        ean || null,
        category || null,
        JSON.stringify(variants ?? []),
        req.params.id,
      ],
    );

    if (result.affectedRows === 0) {
      const [rows] = await pool.query("SELECT id FROM products WHERE id = ?", [
        req.params.id,
      ]);

      if (rows.length === 0) {
        return res.status(404).json({ error: "Product not found" });
      }
    }

    const [rows] = await pool.query("SELECT * FROM products WHERE id = ?", [
      req.params.id,
    ]);

    let searchIndexUpdated = true;

    try {
      await indexProducts(rows);
    } catch (error) {
      searchIndexUpdated = false;
      console.error("Failed to update product in Algolia:", error);
    }

    res.json({
      message: "Product updated",
      searchIndexUpdated,
      ...(searchIndexUpdated
        ? {}
        : {
            warning:
              "Product was updated, but the search index could not be updated.",
          }),
    });
  } catch (error) {
    console.error("Error updating product:", error);
    res.status(500).json({ error: "Failed to update product" });
  }
});

// Delete product image
router.delete("/admin/products/:sku/image", async (req, res) => {
  const { sku } = req.params;

  try {
    const [products] = await pool.query(
      "SELECT image_path FROM products WHERE sku = ? LIMIT 1",
      [sku],
    );

    if (products.length === 0) {
      return res.status(404).json({ error: "Product not found." });
    }

    const imagePath = products[0].image_path;

    if (!imagePath) {
      return res.status(404).json({ error: "Product has no image." });
    }

    await removeProductImage(imagePath);

    await pool.query(
      `UPDATE products
       SET image_path = NULL, image_url = NULL
       WHERE sku = ?`,
      [sku],
    );

    return res.json({ message: "Product image deleted." });
  } catch (error) {
    console.error("Failed to delete product image:", error);
    return res.status(500).json({
      error: "Failed to delete product image.",
    });
  }
});

// Delete product

router.delete("/admin/products/:id", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM products WHERE id = ?", [
      req.params.id,
    ]);

    if (rows.length === 0) {
      return res.status(404).json({ error: "Product not found" });
    }

    const product = rows[0];

    const [result] = await pool.query("DELETE FROM products WHERE id = ?", [
      req.params.id,
    ]);

    let searchIndexUpdated = true;

    try {
      const objectID = product.sku
        ? String(product.sku)
        : `product-${product.id}`;

      await removeProducts([objectID]);
    } catch (error) {
      searchIndexUpdated = false;
      console.error("Failed to remove product from Algolia:", error);
    }

    res.json({
      message: "Product deleted",
      searchIndexUpdated,
      ...(searchIndexUpdated
        ? {}
        : {
            warning:
              "Product was deleted, but the search index could not be updated.",
          }),
    });
  } catch (error) {
    console.error("Error deleting product:", error);
    res.status(500).json({ error: "Failed to delete product" });
  }
});

// Get all orders

router.get("/admin/orders", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM orders ORDER BY id DESC");

    res.json(rows);
  } catch (error) {
    console.error("Error fetching orders:", error);
    res.status(500).json({ error: "Failed to fetch orders" });
  }
});

// Get order by ID

router.get("/admin/orders/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const [orders] = await pool.query("SELECT * FROM orders WHERE id = ?", [
      id,
    ]);

    if (orders.length === 0) {
      return res.status(404).json({ error: "Order not found" });
    }

    const [items] = await pool.query(
      `SELECT order_items.*, products.name
       FROM order_items
       JOIN products ON order_items.product_id = products.id
       WHERE order_items.order_id = ?`,
      [id],
    );

    res.json({ order: orders[0], items });
  } catch (error) {
    console.error("Error fetching order:", error);
    res.status(500).json({ error: "Failed to fetch order" });
  }
});

// Import products from supplier

router.post("/admin/products/import/:format", async (req, res) => {
  let connection;
  let transactionStarted = false;

  try {
    const { format } = req.params;

    if (!["csv", "xml"].includes(format)) {
      return res.status(400).json({
        error: "Format must be csv or xml.",
      });
    }

    const products = await getSupplierCatalog(format);

    const validProducts = [];
    const skippedProducts = [];

    for (const productCandidate of products) {
      const result = importedProductSchema.safeParse(productCandidate);

      if (!result.success) {
        skippedProducts.push({
          sku: productCandidate.sku ?? null,
          reasons: result.error.issues.map((issue) => issue.message),
        });

        continue;
      }

      validProducts.push(result.data);
    }

    let created = 0;
    let updated = 0;

    connection = await pool.getConnection();

    await connection.beginTransaction();
    transactionStarted = true;

    for (const product of validProducts) {
      const [existingProducts] = await connection.query(
        "SELECT id FROM products WHERE sku = ? LIMIT 1",
        [product.sku],
      );

      const variants = JSON.stringify(product.variants);

      const supplierUpdatedAt = product.updatedAt
        ? new Date(product.updatedAt.replace(" ", "T"))
        : null;

      if (supplierUpdatedAt && Number.isNaN(supplierUpdatedAt.getTime())) {
        skippedProducts.push({
          sku: product.sku,
          reasons: ["Invalid update date"],
        });

        continue;
      }

      if (existingProducts.length > 0) {
        await connection.query(
          `UPDATE products
           SET name = ?, price = ?, ean = ?, category = ?, stock = ?,
               variants = ?, supplier_updated_at = ?
           WHERE sku = ?`,
          [
            product.name,
            product.price,
            product.ean ?? null,
            product.category ?? null,
            product.stock,
            variants,
            supplierUpdatedAt,
            product.sku,
          ],
        );

        updated++;
      } else {
        await connection.query(
          `INSERT INTO products
           (name, description, price, image, sku, ean, category,
            stock, variants, supplier_updated_at)
           VALUES (?, NULL, ?, NULL, ?, ?, ?, ?, ?, ?)`,
          [
            product.name,
            product.price,
            product.sku,
            product.ean ?? null,
            product.category ?? null,
            product.stock,
            variants,
            supplierUpdatedAt,
          ],
        );

        created++;
      }
    }

    await connection.commit();
    transactionStarted = false;

    let searchIndexUpdated = true;

    try {
      const skus = validProducts
        .filter((product) => {
          const supplierUpdatedAt = product.updatedAt
            ? new Date(product.updatedAt.replace(" ", "T"))
            : null;

          return !(
            supplierUpdatedAt && Number.isNaN(supplierUpdatedAt.getTime())
          );
        })
        .map((product) => product.sku);

      if (skus.length > 0) {
        const [importedProducts] = await pool.query(
          "SELECT * FROM products WHERE sku IN (?)",
          [skus],
        );

        await indexProducts(importedProducts);
      }
    } catch (error) {
      searchIndexUpdated = false;
      console.error("Failed to sync imported products with Algolia:", error);
    }

    res.json({
      format,
      received: products.length,
      created,
      updated,
      skipped: skippedProducts.length,
      skippedProducts,
      searchIndexUpdated,
      ...(searchIndexUpdated
        ? {}
        : {
            warning:
              "Products were imported, but the search index could not be updated.",
          }),
    });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    console.error("Supplier import failed:", error);

    res.status(500).json({
      error: "Failed to import supplier catalogue.",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Upload image

router.post("/admin/products/:sku/image", receiveImage, async (req, res) => {
  const sku = typeof req.params.sku === "string" ? req.params.sku : "";

  if (!sku) {
    return res.status(400).json({ error: "Invalid sku" });
  }

  if (!req.file) {
    return res.status(400).json({
      error: 'Missing image. Send the image file in the field "image"',
    });
  }

  let products;

  try {
    [products] = await pool.query(
      "SELECT sku, image_path FROM products WHERE sku = ? LIMIT 1",
      [sku],
    );
  } catch (error) {
    console.error("MySQL lookup failed:", error);

    return res.status(500).json({
      error: "Failed to fetch product.",
    });
  }

  if (products.length === 0) {
    return res.status(404).json({
      error: "Product not found.",
    });
  }

  const oldImagePath = products[0].image_path;

  let image;

  try {
    image = await uploadProductImage(sku, {
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
    });
  } catch (error) {
    console.error("Supabase upload failed:", error);

    return res.status(502).json({
      error: "The image service is not responding. Try again later.",
    });
  }

  try {
    const [result] = await pool.query(
      `UPDATE products
         SET image_path = ?, image_url = ?
         WHERE sku = ?`,
      [image.path, image.url, sku],
    );

    if (result.affectedRows === 0) {
      throw new Error("Could not save image information in MySQL.");
    }
  } catch (error) {
    console.error("MySQL update failed:", error);

    try {
      await removeProductImage(image.path);
    } catch (cleanupError) {
      console.error("Failed to clean up new image:", cleanupError);
    }

    return res.status(500).json({
      error: "Failed to save product image.",
    });
  }

  if (oldImagePath && oldImagePath !== image.path) {
    try {
      await removeProductImage(oldImagePath);
    } catch (error) {
      console.error("Failed to remove old image:", error);
    }
  }

  return res.status(201).json({
    path: image.path,
    url: image.url,
  });
});

export default router;
