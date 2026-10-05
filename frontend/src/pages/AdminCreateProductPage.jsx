import React from 'react'
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import styles from './AdminCreateProductPage.module.css';


const AdminCreateProductPage = () => {


    const navigate = useNavigate();

    const [product, setProduct] = useState({
        name: '',
        description: '',
        price: '',
        image: ''
    });

    const handleChange = (e) => {
        setProduct({
            ...product,
            [e.target.name]: e.target.value
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            const response = await api.post('/admin/products', product);

            console.log('Product created:', response.data);

            navigate('/admin/products');
        } catch (error) {
            console.error('Failed to create product:', error);
        }
    };

    return (

        <main className={styles.adminCreateProductPage}>

            <h1>Add Product</h1>

            <form
                className={styles.productForm}
                onSubmit={handleSubmit}
            >

                <div className={styles.inputGroup}>
                    <label htmlFor="name">Name</label>

                    <input
                        type="text"
                        id="name"
                        name="name"
                        value={product.name}
                        onChange={handleChange}
                        required
                    />
                </div>

                <div className={styles.inputGroup}>
                    <label htmlFor="description">Description</label>

                    <textarea
                        id="description"
                        name="description"
                        value={product.description}
                        onChange={handleChange}
                        required
                    />
                </div>

                <div className={styles.inputGroup}>
                    <label htmlFor="price">Price</label>

                    <input
                        type="number"
                        id="price"
                        name="price"
                        value={product.price}
                        onChange={handleChange}
                        min="0"
                        step="0.01"
                        max="99999"
                        required
                    />
                </div>

                <div className={styles.inputGroup}>
                    <label htmlFor="image">Image URL</label>

                    <input
                        type="text"
                        id="image"
                        name="image"
                        value={product.image}
                        onChange={handleChange}
                        placeholder="images/products/product-name.jpg"
                        required
                    />
                </div>

                <button
                    className={styles.submitButton}
                    type="submit"
                >
                    Add Product
                </button>

            </form>

        </main>
    );
};




export default AdminCreateProductPage