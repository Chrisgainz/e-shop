import React from "react";
import { useParams } from "react-router-dom";
import { useState, useEffect } from "react";
import { useContext } from "react";
import { CartContext } from "../context/CartContext";
import { useNavigate } from "react-router-dom";
import { Link } from "react-router-dom";
import styles from "./ProductPage.module.css";
import api, { API_URL } from "../api/axios";
import { getRates } from "../services/currency-service.js";

const ProductPage = () => {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const { addToCart } = useContext(CartContext);
  const [eurRate, setEurRate] = useState(null);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const response = await api.get(`/products/${id}`);
        setProduct(response.data);
      } catch (error) {
        console.error("Error fetching product:", error);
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

  if (!product) {
    return <div>Laddar...</div>;
  }

  return (
    <main className={styles.productPage}>
      <div className={styles.productImage}>
        <img src={`${API_URL}/${product.image}`} alt={product.name} />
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
