import React, { useEffect, useState } from "react";
import api from "../api/axios";
import ProductCard from "../components/ProductCard";
import styles from "./ProductsPage.module.css";
import { getRates } from "../services/currency-service.js";

const ProductsPage = () => {
  const [products, setProducts] = useState([]);
  const [eurRate, setEurRate] = useState(null);
  const [category, setCategory] = useState("");
  const [sortBy, setSortBy] = useState("relevance");
  const [inStock, setInStock] = useState(false);
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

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
        const params = {
          q: "",
          page,
          pageSize: 10,
          sortBy,
        };

        if (category) params.category = category;
        if (inStock) params.inStock = true;

        const response = await api.get("/search", { params });

        setProducts(response.data.data);
        setTotalPages(response.data.meta.totalPages);
        setCategories(response.data.meta.categories || []);
      } catch (error) {
        console.error("Error fetching products:", error);
      }
    };

    fetchProducts();
  }, [category, sortBy, inStock, page]);

  return (
    <div className={styles.productsPage}>
      <h1>Produkter</h1>

      <div className={styles.filterContainer}>
        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Alla kategorier</option>
          {categories.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value);
            setPage(1);
          }}
        >
          <option value="relevance">Relevans</option>
          <option value="price_asc">Lägsta pris</option>
          <option value="price_desc">Högsta pris</option>
          <option value="name_asc">Namn A-Ö</option>
        </select>
      </div>

      <label className={styles.stockFilter}>
        <input
          type="checkbox"
          checked={inStock}
          onChange={(e) => {
            setInStock(e.target.checked);
            setPage(1);
          }}
        />
        Visa endast produkter i lager
      </label>

      <div className={styles.productsContainer}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} eurRate={eurRate} />
        ))}
      </div>

      {totalPages > 1 && (
        <div className={styles.pagination}>
          <button onClick={() => setPage(page - 1)} disabled={page === 1}>
            Föregående
          </button>

          <span>
            Sida {page} av {totalPages}
          </span>

          <button
            onClick={() => setPage(page + 1)}
            disabled={page === totalPages}
          >
            Nästa
          </button>
        </div>
      )}
    </div>
  );
};

export default ProductsPage;
