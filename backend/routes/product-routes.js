import express from 'express';
import pool from '../db.js';

const router = express.Router();




router.get("/products", async (req, res) => {
    try {
        const [rows] = await pool.query("SELECT * FROM products");
        res.json(rows);
    } catch (error) {
        console.error("Error querying database:", error);
        res.status(500).send("Error fetching all products from the database");
    }
});

router.get("/products/:id", async (req, res) => {
    try {
        const [rows] = await pool.query(
            "SELECT * FROM products WHERE id = ?",
            [req.params.id]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        res.json(rows[0]);
    } catch (error) {
        console.error("Error fetching product:", error);

        res.status(500).json({
            message: "Failed to get product"
        });
    }
});

export default router;