import React from 'react'
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/axios';
import styles from './AdminProductsPage.module.css'

const AdminProductsPage = () => {

    const [products, setProducts] = useState([]);

    useEffect(() => {
        const getProducts = async () => {
            try {
                const response = await api.get('/products');
                setProducts(response.data);
            } catch (error) {
                console.error("Failed to fetch products:", error);
            }
        };

        getProducts();
    }, []);

    return (
        <main className={styles.adminProductsPage}>

            <h1>Manage products</h1>

            <div className={styles.productList}>

                {products.map((product) => (
                    <article
                        className={styles.productCard}
                        key={product.id}>
                        <h2>{product.name}</h2>

                        <p>{product.description}</p>

                        <p className={styles.price}>Price: ${product.price}</p>
                        <Link to={`/admin/products/${product.id}`}
                        className={styles.editButton}>
                            Edit product
                        </Link>
                    </article>
                ))}
            </div>
        </main>
    )
}

export default AdminProductsPage