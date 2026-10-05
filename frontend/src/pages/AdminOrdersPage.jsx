import React from 'react'
import { useState, useEffect } from 'react';
import api from '../api/axios';
import { Link } from 'react-router-dom';
import styles from './AdminOrdersPage.module.css'


const AdminOrdersPage = () => {
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const response = await api.get('/admin/orders');
        setOrders(response.data);
      } catch (error) {
        console.error("Error fetching orders:", error);
      }
    };

    fetchOrders();
  }, []);

  return (
    <main className={styles.adminOrdersPage}>
      <h1>Orders</h1>

      <div className={styles.orderList}>
        {orders.map((order) => (

          <article key={order.id}
            className={styles.orderCard}>

            <p>
              <strong>Order ID:</strong> {order.id}
            </p>

            <p>
              <strong>Date:</strong> {new Date(order.created_at).toLocaleString()}
            </p>

            <p>
              <strong>Customer:</strong> {order.customer_name}
            </p>

            <Link to={`/admin/orders/${order.id}`}
              className={styles.detailsButton}>
              View Details
            </Link>

          </article>
        ))}

      </div>
    </main>
  )
}

export default AdminOrdersPage