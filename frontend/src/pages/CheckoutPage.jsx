import React from 'react'
import { useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import api from '../api/axios';
import styles from './CheckoutPage.module.css';



const CheckoutPage = () => {

    const navigate = useNavigate();

    const { cart, clearCart } = useContext(CartContext);

    const [customer, setCustomer] = useState({
        name: '',
        email: '',
        address: ''
    });

    const handleChange = (e) => {
        setCustomer({
            ...customer,
            [e.target.name]: e.target.value
        });
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const response = await api.post('/orders', {
                cart: cart, customer: customer
            });
            console.log("Order submitted:", response.data);
            clearCart();
            navigate('/thank-you');
        } catch (error) {
            console.error("Error submitting order:", error);
        }

    }

    return (

        <main className={styles.checkoutPage}>
            <h1>Checkout</h1>

            <form className={styles.checkoutForm} onSubmit={handleSubmit}>

                <div className={styles.inputGroup}>
                    <label htmlFor='name'>Name:</label>
                    <input type="text"
                        id="name"
                        name="name"
                        value={customer.name}
                        onChange={handleChange} required />
                </div>

                <div className={styles.inputGroup}>
                    <label htmlFor='email'>Email:</label>
                    <input type="email"
                        id="email"
                        name="email"
                        value={customer.email}
                        onChange={handleChange} required />
                </div>

                <div className={styles.inputGroup}>
                    <label htmlFor='address'>Address:</label>
                    <input type="text"
                        id="address"
                        name="address"
                        value={customer.address} onChange={handleChange} required />
                </div>


                <button type="submit">Submit</button>

            </form>

        </main >
    )
}

export default CheckoutPage