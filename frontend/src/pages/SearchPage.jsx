import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../api/axios";
import ProductCard from "../components/ProductCard";
import styles from "./ProductsPage.module.css";
import { getRates } from "../services/currency-service.js";

const SearchPage = () => {
  const [searchParams] = useSearchParams();
  const query = searchParams.get("q") || "";

  const [products, setProducts] = useState([]);
  const [eurRate, setEurRate] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getRates()
      .then((data) => setEurRate(data.rates.EUR))
      .catch((error) => {
        console.error("Failed to fetch exchange rates:", error);
        setEurRate(null);
      });
  }, []);

  useEffect(() => {
    setPage(1);
  }, [query]);

  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await api.get("/search", {
          params: {
            q: query,
            page,
            pageSize: 10,
          },
        });

        setProducts(response.data.data);
        setTotalPages(response.data.meta.totalPages);
      } catch (error) {
        console.error("Error searching products:", error);
        setProducts([]);
        setTotalPages(0);
        setError("Search is temporarily unavailable. Please try again.");
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [query, page]);

  return (
    <div className={styles.productsPage}>
      <h1>Search results for "{query}"</h1>

      {loading && <p>Searching products...</p>}

      {error && <p role="alert">{error}</p>}

      {!loading && !error && products.length === 0 && <p>No products found.</p>}

      <div className={styles.productsContainer}>
        {products.map((product) => (
          <ProductCard key={product.sku} product={product} eurRate={eurRate} />
        ))}
      </div>

      {!loading && !error && totalPages > 1 && (
        <div>
          <button
            onClick={() => setPage((currentPage) => currentPage - 1)}
            disabled={page === 1}
          >
            Previous
          </button>

          <span>
            {" "}
            Page {page} of {totalPages}{" "}
          </span>

          <button
            onClick={() => setPage((currentPage) => currentPage + 1)}
            disabled={page === totalPages}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
};

export default SearchPage;
