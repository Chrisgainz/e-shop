import React from 'react'
import { useContext } from 'react';
import { CartContext } from '../context/CartContext';
import { Link } from 'react-router-dom';
import styles from './CartPage.module.css';
import { API_URL } from '../api/axios';

const CartPage = () => {
    const { cart } = useContext(CartContext);

    return (
        <main className={styles.cartPage}>
            <h1>Varukorg</h1>

            {cart.length === 0 ? (
                <p className={styles.emptyCart}>
                    Din varukorg är tom.</p>
            ) : (
                <div className={styles.cartContent}>
                    <ul className={styles.cartList}>
                        {cart.map((item) => (
                            <li key={item.id}
                                className={styles.cartItem}>
                                <img className={styles.image}
                                    src={`${API_URL}/${item.image}`}
                                    alt={item.name}
                                />
                                <div className={styles.itemInfo}>
                                    <h3>{item.name}</h3>
                                    <p>Pris: {Number(item.price).toFixed(2)} kr
                                    </p>
                                </div>
                            </li>

                        ))}
                    </ul>
                    <Link to="/checkout"
                        className={styles.checkoutButton}>Gå till checkout</Link>
                </div>
            )}
        </main >
    )
}

export default CartPage