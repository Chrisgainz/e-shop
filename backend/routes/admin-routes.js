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
import adminAuth from "../middleware/admin-auth.js";

const router = express.Router();

router.post("/admin/auth", (req, res) => {
  const adminPassword = process.env.ADMIN_PASSWORD;
  const { password } = req.body;

  if (!adminPassword) {
    return res.status(500).json({
      error: "Admin authentication is not configured.",
    });
  }

  if (typeof password !== "string" || password !== adminPassword) {
    return res.status(401).json({
      error: "Felaktigt administratörslösenord.",
    });
  }

  return res.json({ authenticated: true });
});


router.use("/admin", adminAuth);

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
              "Produkten sparades, men sökindexet kunde inte uppdateras.",
          }),
    });
  } catch (error) {
    console.error("Error adding product:", error);
    res.status(500).json({ error: "Kunde inte lägga till produkten." });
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
        return res.status(404).json({ error: "Produkten hittades inte" });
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
      message: "Produkten uppdaterades",
      searchIndexUpdated,
      ...(searchIndexUpdated
        ? {}
        : {
            warning:
              "Produkten uppdaterades, men sökindexet kunde inte uppdateras.",
          }),
    });
  } catch (error) {
    console.error("Error updating product:", error);
    res.status(500).json({ error: "Kunde inte uppdatera produkten." });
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
      return res.status(404).json({ error: "Produkten hittades inte." });
    }

    const imagePath = products[0].image_path;

    if (!imagePath) {
      return res.status(404).json({ error: "Produkten saknar bild." });
    }

    await removeProductImage(imagePath);

    await pool.query(
      `UPDATE products
       SET image_path = NULL, image_url = NULL
       WHERE sku = ?`,
      [sku],
    );

    return res.json({ message: "Produktbilden har tagits bort." });
  } catch (error) {
    console.error("Failed to delete product image:", error);
    return res.status(500).json({
      error: "Kunde inte ta bort produktbilden.",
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
      return res.status(404).json({ error: "Produkten hittades inte" });
    }

    const product = rows[0];

    const [result] = await pool.query("DELETE FROM products WHERE id = ?", [
      req.params.id,
    ]);

    let imageWarning = "";

    if (product.image_path) {
      try {
        await removeProductImage(product.image_path);
      } catch (error) {
        console.error("Failed to remove product image from Supabase:", error);
        imageWarning =
          "Produkten raderades, men bilden kunde inte tas bort från Supabase.";
      }
    }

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
      message: "Produkten har tagits bort",
      searchIndexUpdated,
      warning:
        imageWarning ||
        (!searchIndexUpdated
          ? "Produkten har tagits bort, men sökindexet kunde inte uppdateras."
          : ""),
    });
  } catch (error) {
    console.error("Error deleting product:", error);
    res.status(500).json({ error: "Kunde inte ta bort produkten." });
  }
});

// Delete all products

router.delete("/admin/products", async (req, res) => {
  let connection;

  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [products] = await connection.query(`
      SELECT
        p.id,
        p.sku,
        p.image_path,
        EXISTS (
          SELECT 1
          FROM order_items oi
          WHERE oi.product_id = p.id
        ) AS has_orders
      FROM products p
    `);

    const removableProducts = products.filter(
      (product) => Number(product.has_orders) === 0,
    );

    const productIds = removableProducts.map((product) => product.id);

    if (productIds.length > 0) {
      await connection.query("DELETE FROM products WHERE id IN (?)", [
        productIds,
      ]);
    }

    await connection.commit();

    let imageWarning = "";

    for (const product of removableProducts) {
      if (!product.image_path) continue;

      try {
        await removeProductImage(product.image_path);
      } catch (error) {
        console.error(
          `Failed to remove image for product ${product.sku}:`,
          error,
        );
        imageWarning = "Vissa produktbilder kunde inte tas bort från Supabase.";
      }
    }

    let searchIndexUpdated = true;

    try {
      const objectIDs = products.map((product) =>
        product.sku ? String(product.sku) : `product-${product.id}`,
      );

      if (objectIDs.length > 0) {
        await removeProducts(objectIDs);
      }
    } catch (error) {
      searchIndexUpdated = false;
      console.error("Failed to clear Algolia products:", error);
    }

    return res.json({
      message: "Rensning av katalog klar.",
      deleted: removableProducts.length,
      preserved: products.length - removableProducts.length,
      searchIndexUpdated,
      warning:
        imageWarning ||
        (!searchIndexUpdated
          ? "MySQL uppdaterades, men Algolia kunde inte uppdateras."
          : ""),
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error("Failed to delete all products:", error);

    return res.status(500).json({
      error: "Kunde inte rensa katalog.",
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Get all orders

router.get("/admin/orders", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM orders ORDER BY id DESC");

    res.json(rows);
  } catch (error) {
    console.error("Error fetching orders:", error);
    res.status(500).json({ error: "Kunde inte hämta beställningarna." });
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
      return res.status(404).json({ error: "Beställningen hittades inte." });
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
    res.status(500).json({ error: "Kunde inte hämta beställningen." });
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
        error: "Formatet måste vara csv eller xml.",
      });
    }

    const products = await getSupplierCatalog(format);

    const validProducts = [];
    const skippedProducts = [];

    for (const productCandidate of products) {
      const result = importedProductSchema.safeParse(productCandidate);

      if (!result.success) {
        const reasons = result.error.issues.map((issue) => {
          if (
            issue.path.includes("price") &&
            Number.isNaN(productCandidate.price)
          ) {
            return `Ogiltigt pris: leverantören angav "${productCandidate.priceRaw}"`;
          }

          return issue.message;
        });

        skippedProducts.push({
          sku: productCandidate.sku ?? null,
          reasons,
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
          reasons: ["Ogiltigt uppdateringsdatum"],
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
              "Produkterna importerades, men sökindexet kunde inte uppdateras.",
          }),
    });
  } catch (error) {
    if (connection && transactionStarted) {
      await connection.rollback();
    }

    console.error("Supplier import failed:", error);

    const isTimeout = error.status === 503;

    res.status(isTimeout ? 503 : 502).json({
      error: isTimeout
        ? "Leverantörens tjänst svarar inte. Försök igen senare."
        : "Kunde inte hämta eller importera leverantörskatalogen.",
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
    return res.status(400).json({ error: "Ogiltig sku" });
  }

  if (!req.file) {
    return res.status(400).json({
      error: 'Ingen bild bifogad. Skicka bildfilen i fältet "image"',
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
      error: "Kunde inte hämta produkten.",
    });
  }

  if (products.length === 0) {
    return res.status(404).json({
      error: "Produkten hittades inte.",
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
      error: "Bildtjänsten svarar inte. Försök igen senare.",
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
      error: "Kunde inte spara produktbilden.",
    });
  }

  let searchWarning = "";

  try {
    const [updatedProducts] = await pool.query(
      "SELECT * FROM products WHERE sku = ?",
      [sku],
    );

    await indexProducts(updatedProducts);
  } catch (error) {
    console.error("Failed to update Algolia image:", error);
    searchWarning = "Bilden sparades, men sökindexet kunde inte uppdateras.";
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
    warning: searchWarning,
  });
});

export default router;
