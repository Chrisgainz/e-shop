import express from 'express';
import pool from '../db.js';


const router = express.Router();


router.post("/admin/products", async (req, res) => {
    try {
        const { name, description, price, image } = req.body;

        const [result] = await pool.query(
            "INSERT INTO products (name, description, price, image) VALUES (?, ?, ?, ?)",
            [name, description, price, image]
        );
        res.status(201).json({ id: result.insertId, name, description, price, image });
    } catch (error) {
        console.error("Error adding product:", error);
        res.status(500).json({ error: "Failed to add product" });
    }
});


router.put("/admin/products/:id", async (req, res) => {
    try {

        const { name, description, price, image } = req.body;

        const [result] = await pool.query(
            "UPDATE products SET name = ?, description = ?, price = ?, image = ? WHERE id = ?",
            [name, description, price, image, req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: "Product not found" });
        }


        res.json({
            message: "Product updated"
        });

    } catch (error) {
        console.error("Error updating product:", error);
        res.status(500).json({ error: "Failed to update product" });
    }

});


router.delete("/admin/products/:id", async (req, res) => {
    try {
        const [result] = await pool.query(
            "DELETE FROM products WHERE id = ?",
            [req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: "Product not found" });
        }

        res.json({ message: "Product deleted" });

    } catch (error) {
        console.error("Error deleting product:", error);
        res.status(500).json({ error: "Failed to delete product" });
    }

});

router.get("/admin/orders", async (req, res) => {
    try {
        const [rows] = await pool.query("SELECT * FROM orders ORDER BY id DESC");
        res.json(rows);
    } catch (error) {
        console.error("Error fetching orders:", error);
        res.status(500).json({ error: "Failed to fetch orders" });
    }
});

router.get("/admin/orders/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const [orders] = await pool.query("SELECT * FROM orders WHERE id = ?", [id]);

        if (orders.length === 0) {
            return res.status(404).json({ error: "Order not found" });
        }

        const [items] = await pool.query(
            `SELECT order_items.*, products.name
            FROM order_items
            JOIN products ON order_items.product_id = products.id
            WHERE order_items.order_id = ?`,
            [id]
        );

        res.json({ order: orders[0], items });
    } catch (error) {
        console.error("Error fetching order:", error);
        res.status(500).json({ error: "Failed to fetch order" });
    }
});

export default router;