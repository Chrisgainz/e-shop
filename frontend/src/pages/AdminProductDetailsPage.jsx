import React from "react";
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/axios";
import styles from "./AdminProductDetailsPage.module.css";

const AdminProductDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [warning, setWarning] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [imageMessage, setImageMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [updating, setUpdating] = useState(false);

  const [product, setProduct] = useState({
    name: "",
    description: "",
    price: "",
    stock: 0,
  });

  const handleChange = (e) => {
    setProduct({
      ...product,
      [e.target.name]: e.target.value,
    });
  };

  const handleImageUpload = async () => {
    if (!imageFile) {
      setImageMessage("Välj en bild först.");
      return;
    }

    const formData = new FormData();
    formData.append("image", imageFile);

    try {
      setUploading(true);
      setImageMessage("");

      const uploadResponse = await api.post(
        `/admin/products/${product.sku}/image`,
        formData,
        { timeout: 60000 },
      );

      const response = await api.get(`/products/${id}`);
      setProduct(response.data);
      setImageFile(null);

      if (uploadResponse.data.warning) {
        setImageMessage(uploadResponse.data.warning);
      } else {
        setImageMessage("Bilden har laddats upp!");
      }
    } catch (error) {
      console.error("Image upload failed:", error);

      setImageMessage(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Kunde inte ladda upp bilden.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setUpdating(true);

      const response = await api.put(`/admin/products/${id}`, product);

      navigate("/admin/products", {
        state: { warning: response.data.warning || "" },
      });
    } catch (error) {
      console.error("Failed to update product:", error);
    } finally {
      setUpdating(false);
    }
  };

  const handleDelete = async () => {
    try {
      const response = await api.delete(`/admin/products/${id}`);

      navigate("/admin/products", {
        state: { warning: response.data.warning || "" },
      });
    } catch (error) {
      console.error("Failed to delete product:", error);
    }
  };

  useEffect(() => {
    const getProduct = async () => {
      try {
        const response = await api.get(`/products/${id}`);
        console.log(response.data);
        setProduct(response.data);
      } catch (error) {
        console.error("Failed to fetch product:", error);
      }
    };

    getProduct();
  }, [id]);

  return (
    <main className={styles.adminProductDetailsPage}>
      <h1>Redigera produkt</h1>

      {warning && <p className={styles.warning}>{warning}</p>}

      {product.image_url && (
        <img
          className={styles.productImage}
          src={product.image_url}
          alt={product.name}
        />
      )}

      <form className={styles.productForm} onSubmit={handleSubmit}>
        <div className={styles.inputGroup}>
          <label>Produktnamn</label>
          <input
            type="text"
            name="name"
            value={product.name}
            onChange={handleChange}
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label>Produktbeskrivning</label>
          <textarea
            name="description"
            value={product.description ?? ""}
            onChange={handleChange}
            required
          ></textarea>
        </div>

        <div className={styles.inputGroup}>
          <label>Pris</label>
          <input
            type="number"
            name="price"
            value={product.price}
            onChange={handleChange}
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label>Lagersaldo</label>
          <input
            type="number"
            name="stock"
            value={product.stock}
            onChange={handleChange}
            min="0"
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label>Produktbild (JPEG eller PNG)</label>

          <input
            type="file"
            accept="image/jpeg,image/png"
            onChange={(e) => setImageFile(e.target.files[0])}
          />

          <button
            type="button"
            className={styles.submitButton}
            onClick={handleImageUpload}
            disabled={!imageFile || uploading}
          >
            {uploading ? "Laddar upp..." : "Ladda upp bild"}
          </button>

          {imageMessage && <p className={styles.warning}>{imageMessage}</p>}
        </div>

        <button
          className={styles.submitButton}
          type="submit"
          disabled={updating}
        >
          {updating ? "Uppdaterar..." : "Uppdatera produkt"}
        </button>
        <button
          className={styles.deleteButton}
          type="button"
          onClick={handleDelete}
        >
          Radera produkt
        </button>
      </form>
    </main>
  );
};

export default AdminProductDetailsPage;
