import React from "react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/axios";
import styles from "./AdminCreateProductPage.module.css";

const AdminCreateProductPage = () => {
  const navigate = useNavigate();

  const [warning, setWarning] = useState("");
  const [imageMessage, setImageMessage] = useState("");
  const [imageFile, setImageFile] = useState(null);

  const [creating, setCreating] = useState(false);

  const [product, setProduct] = useState({
    sku: "",
    name: "",
    description: "",
    price: "",
    ean: "",
    category: "",
    stock: 0,
    variants: "",
  });

  const handleChange = (e) => {
    setProduct({
      ...product,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setCreating(true);
      setWarning("");

      const productData = {
        ...product,
        price: Number(product.price),
        stock: Number(product.stock),
        variants: product.variants
          .split(",")
          .map((variant) => variant.trim())
          .filter(Boolean),
      };

      const response = await api.post("/admin/products", productData);

      if (imageFile) {
        const formData = new FormData();
        formData.append("image", imageFile);

        await api.post(`/admin/products/${product.sku}/image`, formData, {
          timeout: 60000,
        });
      }

      if (!response.data.searchIndexUpdated) {
        setWarning(response.data.warning);
      }

      navigate("/admin/products", {
        state: {
          warning: response.data.warning || "",
        },
      });
    } catch (error) {
      console.error("Failed to create product:", error);

      setWarning(error.response?.data?.error || "Kunde inte skapa produkten.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <main className={styles.adminCreateProductPage}>
      <h1>Lägg till produkt</h1>

      {warning && (
        <p className={styles.warning} role="alert">
          {warning}
        </p>
      )}

      <form className={styles.productForm} onSubmit={handleSubmit}>
        <div className={styles.inputGroup}>
          <label htmlFor="sku">SKU</label>
          <input
            type="text"
            id="sku"
            name="sku"
            value={product.sku}
            onChange={handleChange}
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="name">Produktnamn</label>
          <input
            type="text"
            id="name"
            name="name"
            value={product.name}
            onChange={handleChange}
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="description">Produktbeskrivning</label>
          <textarea
            id="description"
            name="description"
            value={product.description}
            onChange={handleChange}
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="price">Pris</label>
          <input
            type="number"
            id="price"
            name="price"
            value={product.price}
            onChange={handleChange}
            min="0"
            step="0.01"
            max="99999"
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="ean">EAN</label>
          <input
            type="text"
            id="ean"
            name="ean"
            value={product.ean}
            onChange={handleChange}
          />
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="category">Kategori</label>
          <select
            id="category"
            name="category"
            value={product.category}
            onChange={handleChange}
            required
          >
            <option value="">Välj kategori</option>
            <option value="Mineraler">Mineraler</option>
            <option value="Vitaminer">Vitaminer</option>
            <option value="Träning">Träning</option>
            <option value="Fettsyror">Fettsyror</option>
            <option value="Mage">Mage</option>
            <option value="Protein">Protein</option>
          </select>
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="stock">Lagerantal</label>
          <input
            type="number"
            id="stock"
            name="stock"
            value={product.stock}
            onChange={handleChange}
            min="0"
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="variants">Varianter (separera med kommatecken)</label>
          <textarea
            id="variants"
            name="variants"
            value={product.variants}
            onChange={handleChange}
            placeholder="Exempel: 60 st, 120 st"
          />
        </div>

        <div className={styles.inputGroup}>
          <label htmlFor="image">Produktbild (JPEG eller PNG)</label>

          <input
            type="file"
            id="image"
            accept="image/jpeg,image/png"
            onChange={(e) => setImageFile(e.target.files[0] || null)}
          />

          {imageMessage && <p className={styles.warning}>{imageMessage}</p>}
        </div>

        <button
          className={styles.submitButton}
          type="submit"
          disabled={creating}
        >
          {creating ? "Skapar..." : "Skapa produkt"}
        </button>
      </form>
    </main>
  );
};

export default AdminCreateProductPage;
