import express from "express";
import pool from "../db.js";
import { getSupplierCatalog } from "../integrations/supplier-adapter.js";
import { importedProductSchema } from "../schemas/supplier-schemas.js";
import {
  indexProducts,
  removeProducts,
} from "../integrations/search-adapter.js";

const router = express.Router();

// Create product

router.post("/admin/products", async (req, res) => {
  try {
    const { name, description, price, image } = req.body;

    const [result] = await pool.query(
      "INSERT INTO products (name, description, price, image) VALUES (?, ?, ?, ?)",
      [name, description, price, image],
    );

    const product = {
      id: result.insertId,
      name,
      description,
      price,
      image,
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
    const { name, description, price, image } = req.body;

    const [result] = await pool.query(
      "UPDATE products SET name = ?, description = ?, price = ?, image = ? WHERE id = ?",
      [name, description, price, image, req.params.id],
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

export default router;
