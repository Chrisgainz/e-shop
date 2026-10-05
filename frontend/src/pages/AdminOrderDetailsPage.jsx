import React from 'react'
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/axios';
import styles from './AdminOrderDetailsPage.module.css'

const AdminOrderDetailsPage = () => {

  const { id } = useParams();

  const [order, setOrder] = useState(null);

  useEffect(() => {
    const fetchOrderDetails = async () => {
      try {
        const response = await api.get(`/admin/orders/${id}`);
        setOrder(response.data);
      } catch (error) {
        console.error("Error fetching order details:", error);
      }
    };

    fetchOrderDetails();
  }, [id]);

  if (!order) {
    return <p>Loading...</p>;
  }

  return (
    <main className={styles.adminOrderDetailsPage}>

      <h1>Order Details</h1>

      <section className={styles.orderInfo}>

        <h2>Order #{order.order.id}</h2>


        <p>
          <strong>Order ID:</strong> {order.order.id}
        </p>

        <p>
          <strong>Date:</strong> {new Date(order.order.created_at).toLocaleString()}</p>
        <p>

          <strong>Customer:</strong> {order.order.customer_name}
        </p>

        <p>
          <strong>Email:</strong> {order.order.customer_email}
        </p>

        <p>
          <strong>Address:</strong> {order.order.customer_address}
        </p>

        <h2>Items:</h2>

        <ul>

          {order.items.map((item) => (
            <li key={item.id}>
              <strong>{item.name}</strong>
              <span>
                - Quantity: {item.quantity}, Price: ${item.price}
              </span>

            </li>
          ))}

        </ul>
      </section>
    </main>
  )
}




export default AdminOrderDetailsPage