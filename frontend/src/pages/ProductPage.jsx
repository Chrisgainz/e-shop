import React from "react";
import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { useContext } from "react";
import { CartContext } from "../context/CartContext";
import { useNavigate } from "react-router-dom";
import { Link } from "react-router-dom";
import styles from "./ProductPage.module.css";
import api from "../api/axios";
import { getRates } from "../services/currency-service.js";

const ProductPage = () => {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const { addToCart } = useContext(CartContext);
  const [eurRate, setEurRate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.get(`/products/${id}`);
        setProduct(response.data);
      } catch (error) {
        console.error("Error fetching product:", error);
        setProduct(null);
        setError(
          error.response?.status === 404
            ? "Produkten kunde inte hittas."
            : "Kunde inte ladda produkten. Försök igen.",
        );
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  useEffect(() => {
    getRates()
      .then((data) => {
        setEurRate(data.rates.EUR);
      })
      .catch((error) => {
        console.error("Failed to fetch exchange rates:", error);
        setEurRate(null);
      });
  }, []);

  if (loading) {
    return <div>Laddar...</div>;
  }

  if (error) {
    return <div>{error}</div>;
  }

  if (!product) {
    return <div>Produkten kunde inte hittas.</div>;
  }
  return (
    <main className={styles.productPage}>
      <div className={styles.productImage}>
        <img src={product.image_url} alt={product.name} />
      </div>

      <div className={styles.productInfo}>
        <h1>{product.name}</h1>

        <p className={styles.price}>
          Pris: {Number(product.price).toFixed(2)} kr
        </p>

        <p className={styles.price}>
          EUR: {eurRate ? (Number(product.price) * eurRate).toFixed(2) : "..."}
        </p>

        <button
          className={styles.buyButton}
          onClick={() => addToCart(product)}
          disabled={Number(product.stock) <= 0}
        >
          {Number(product.stock) <= 0 ? "Slut i lager" : "Köp"}
        </button>
      </div>
    </main>
  );
};

export default ProductPage;
