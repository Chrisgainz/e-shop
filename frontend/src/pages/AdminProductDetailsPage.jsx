import React from "react";
import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api, { API_URL } from "../api/axios";
import styles from "./AdminProductDetailsPage.module.css";

const AdminProductDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [warning, setWarning] = useState("");

  const [product, setProduct] = useState({
    name: "",
    description: "",
    price: "",
    image: "",
    stock: 0,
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
      const response = await api.put(`/admin/products/${id}`, product);
      if (!response.data.searchIndexUpdated) {
        setWarning(response.data.warning);
        return;
      }
      navigate("/admin/products");
    } catch (error) {
      console.error("Failed to update product:", error);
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
      <h1>Edit product</h1>

      {warning && <p className={styles.warning}>{warning}</p>}

      <img
        className={styles.productImage}
        src={`${API_URL}/${product.image}`}
        alt={product.name}
      />

      <form className={styles.productForm} onSubmit={handleSubmit}>
        <div className={styles.inputGroup}>
          <label>Name</label>
          <input
            type="text"
            name="name"
            value={product.name}
            onChange={handleChange}
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label>Description</label>
          <textarea
            name="description"
            value={product.description}
            onChange={handleChange}
            required
          ></textarea>
        </div>

        <div className={styles.inputGroup}>
          <label>Price</label>
          <input
            type="number"
            name="price"
            value={product.price}
            onChange={handleChange}
            required
          />
        </div>

        <div className={styles.inputGroup}>
          <label>Stock</label>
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
          <label>Img URL</label>
          <input
            type="text"
            name="image"
            value={product.image}
            onChange={handleChange}
            required
          />
        </div>

        <button className={styles.submitButton} type="submit">
          Update Product
        </button>
        <button
          className={styles.deleteButton}
          type="button"
          onClick={handleDelete}
        >
          Delete Product
        </button>
      </form>
    </main>
  );
};

export default AdminProductDetailsPage;
