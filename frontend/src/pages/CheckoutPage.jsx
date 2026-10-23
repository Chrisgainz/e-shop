import React from "react";
import { useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { CartContext } from "../context/CartContext";
import { useCallback } from "react";
import { loadStripe } from "@stripe/stripe-js";
import {
  EmbeddedCheckout,
  EmbeddedCheckoutProvider,
} from "@stripe/react-stripe-js";
import api from "../api/axios";
import styles from "./CheckoutPage.module.css";

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

const CheckoutPage = () => {
  const navigate = useNavigate();

  const { cart } = useContext(CartContext);

  const [customer, setCustomer] = useState({
    name: "",
    email: "",
    address: "",
  });

  const [checkoutReady, setCheckoutReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleChange = (e) => {
    setCustomer({
      ...customer,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMessage("");
    setCheckoutReady(true);
  };

  const fetchClientSecret = useCallback(async () => {
    try {
      const items = cart.map((item) => ({
        sku: item.sku,
        quantity: item.quantity ?? 1,
      }));

      const response = await api.post("/checkout/embedded", {
        items,
        customer,
      });

      return response.data.clientSecret;
    } catch (error) {
      setErrorMessage(
        error.response?.data?.error ||
          "Could not start payment. Please try again.",
      );

      throw error;
    }
  }, [cart, customer]);

  return (
    <main className={styles.checkoutPage}>
      <h1>Checkout</h1>

      {!checkoutReady ? (
        <form className={styles.checkoutForm} onSubmit={handleSubmit}>
          <div className={styles.inputGroup}>
            <label htmlFor="name">Name:</label>
            <input
              type="text"
              id="name"
              name="name"
              value={customer.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className={styles.inputGroup}>
            <label htmlFor="email">Email:</label>
            <input
              type="email"
              id="email"
              name="email"
              value={customer.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className={styles.inputGroup}>
            <label htmlFor="address">Address:</label>
            <input
              type="text"
              id="address"
              name="address"
              value={customer.address}
              onChange={handleChange}
              required
            />
          </div>

          <button type="submit">Submit</button>
        </form>
      ) : (
        <div>
          <h2>Payment</h2>

          {errorMessage && <p role="alert">{errorMessage}</p>}

          <EmbeddedCheckoutProvider
            stripe={stripePromise}
            options={{ fetchClientSecret }}
          >
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        </div>
      )}
    </main>
  );
};

export default CheckoutPage;
