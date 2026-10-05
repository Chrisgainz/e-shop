import React from 'react'
import { useParams } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useContext } from 'react';
import { CartContext } from '../context/CartContext';
import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import styles from './ProductPage.module.css'
import api, { API_URL } from '../api/axios';


const ProductPage = () => {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const { addToCart } = useContext(CartContext);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const response = await api.get(`/products/${id}`);
        setProduct(response.data);
      } catch (error) {
        console.error('Error fetching product:', error);
      }
    };

    fetchProduct();
  }, [id]);

  if (!product) {
    return <div>Loading...</div>;
  }

  return (
    <main className={styles.productPage}>
      <div className={styles.productImage}>
        <img src={`${API_URL}/${product.image}`}
          alt={product.name} />
      </div>

      <div className={styles.productInfo}>
        <h1>{product.name}</h1>

        <p className={styles.description}>
          {product.description}</p>

        <p className={styles.price}>
          Price: ${Number(product.price).toFixed(2)}</p>

        <button className={styles.buyButton} onClick={() => addToCart(product)}>Add to Cart</button>
      </div>
    </main>
  )
}

export default ProductPage