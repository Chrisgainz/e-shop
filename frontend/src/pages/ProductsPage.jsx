import React, { useEffect, useState } from "react";
import api from "../api/axios";
import ProductCard from "../components/ProductCard";
import styles from "./ProductsPage.module.css";
import { getRates } from "../services/currency-service.js";

const ProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [eurRate, setEurRate] = useState(null);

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

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await api.get("/products");
        setProducts(response.data);
      } catch (error) {
        console.error("Error fetching products", error);
      }
    };

    fetchProducts();
  }, []);

  return (
    <div className={styles.productsPage}>
      <h1>Products</h1>
      <div className={styles.productsContainer}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} eurRate={eurRate} />
        ))}
      </div>
    </div>
  );
};

export default ProductsPage;
