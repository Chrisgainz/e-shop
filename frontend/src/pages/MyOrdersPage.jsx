import React, { useState, useEffect } from "react";
import api from "../api/axios";
import styles from "./MyOrdersPage.module.css";

const MyOrdersPage = () => {
  const [orders, setOrders] = useState([]);

  const translateOrderStatus = (status) => {
    const statuses = {
      paid: "Betald",
      pending: "Inväntar betalning",
      cancelled: "Avbruten",
      refunded: "Återbetald",
      failed: "Misslyckad",
    };

    return statuses[status] || status;
  };

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const response = await api.get("/orders/my-orders");
        setOrders(response.data);
      } catch (error) {
        console.error("Error fetching orders:", error);
      }
    };

    fetchOrders();
  }, []);

  return (
    <main className={styles.myOrdersPage}>
      <h1>Mina ordrar</h1>

      <div className={styles.orderList}>
        {orders.map((order) => (
          <article
            key={`${order.order_id}-${order.product_id}`}
            className={styles.orderCard}
          >
            <p>
              <strong>Order #:</strong> {order.order_id}
            </p>

            <p>
              <strong>Datum:</strong>{" "}
              {new Date(order.created_at).toLocaleString("sv-SE")}
            </p>

            <p>
              <strong>Produkt:</strong> {order.product_name}
            </p>

            <p>
              <strong>Antal:</strong> {order.quantity}
            </p>

            <p>
              <strong>Pris:</strong> {order.price} kr
            </p>

            <p>
              <strong>Status:</strong> {translateOrderStatus(order.status)}
            </p>
          </article>
        ))}
      </div>
    </main>
  );
};

export default MyOrdersPage;
