import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../api/axios";
import styles from "./AdminProductsPage.module.css";

const AdminProductsPage = () => {
  const location = useLocation();
  const [products, setProducts] = useState([]);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");

  const getProducts = async () => {
    try {
      const response = await api.get("/products");
      setProducts(response.data);
    } catch (error) {
      console.error("Kunde inte hämta produkter:", error);
    }
  };

  useEffect(() => {
    getProducts();
  }, []);

  const handleDeleteAll = async () => {
    const confirmed = window.confirm(
      "Är du säker på att du vill rensa produktkatalogen? Produkter som ingår i tidigare beställningar kommer att behållas.",
    );

    if (!confirmed) return;

    setDeleting(true);
    setMessage("");

    try {
      const response = await api.delete("/admin/products");
      const result = response.data;

      setMessage(
        `Rensningen är klar! ${result.deleted} produkter har tagits bort och ${result.preserved} har behållits på grund av tidigare beställningar.`,
      );

      await getProducts();
    } catch (error) {
      console.error("Kunde inte rensa produktkatalogen:", error);
      setMessage("Ett fel uppstod när produktkatalogen skulle rensas.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <main className={styles.adminProductsPage}>
      <h1>Hantera produkter</h1>

      {location.state?.warning && (
        <p className={styles.warning} role="alert">
          {location.state.warning}
        </p>
      )}
      {message && <p>{message}</p>}

      <button
        className={styles.deleteAllButton}
        onClick={handleDeleteAll}
        disabled={deleting}
      >
        {deleting ? "Rensar produktkatalogen..." : "Rensa alla produkter"}
      </button>

      <div className={styles.productList}>
        {products.map((product) => (
          <article className={styles.productCard} key={product.id}>
            <h2>{product.name}</h2>

            {product.image_url ? (
              <img
                className={styles.productImage}
                src={product.image_url}
                alt={product.name}
              />
            ) : (
              <div className={styles.productImage}></div>
            )}

            <p className={styles.price}>Pris: {product.price} kr</p>

            <Link
              to={`/admin/products/${product.id}`}
              className={styles.editButton}
            >
              Redigera produkt
            </Link>
          </article>
        ))}
      </div>
    </main>
  );
};

export default AdminProductsPage;
