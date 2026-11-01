import React from "react";
import { useContext } from "react";
import { Link } from "react-router-dom";
import { CartContext } from "../context/CartContext";
import styles from "./ProductCard.module.css";

const ProductCard = ({ product, eurRate }) => {
  const { addToCart } = useContext(CartContext);
  return (
    <div className={styles.card}>
      <Link to={`/products/${product.id}`} className={styles.imageLink}>
        {product.image_url ? (
          <img
            className={styles.image}
            src={product.image_url}
            alt={product.name}
          />
        ) : (
          <div className={styles.image}></div>
        )}
      </Link>

      <div className={styles.content}>
        <Link to={`/products/${product.id}`} className={styles.nameLink}>
          <h2>{product.name}</h2>
        </Link>

        <div className={styles.bottomPart}>
          <p className={styles.productPrice}>
            {Number(product.price).toFixed(2)} kr
          </p>

          <p>
            EUR:{" "}
            {eurRate ? (Number(product.price) * eurRate).toFixed(2) : "..."}
          </p>

          <button
            className={styles.buyButton}
            onClick={() => addToCart(product)}
            disabled={Number(product.stock) <= 0}
          >
            {Number(product.stock) <= 0 ? "Slut" : "Köp"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
