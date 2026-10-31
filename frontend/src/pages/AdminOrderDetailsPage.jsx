import React from 'react'
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/axios';
import styles from './AdminOrderDetailsPage.module.css'

const SHIPPING_LABELS = {
  home_delivery: 'Home delivery',
  service_point: 'Service point',
  parcel_locker: 'Parcel locker',
};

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

        <p>
          <strong>Shipping method:</strong>{' '}
          {SHIPPING_LABELS[order.order.shipping_method] ?? '-'}
        </p>

        <p>
          <strong>Shipping cost:</strong>{' '}
          {Number(order.order.shipping_cost ?? 0).toFixed(2)} SEK
        </p>

        {order.order.service_point_id && (
          <p>
            <strong>Pickup location:</strong> {order.order.service_point_name},{' '}
            {order.order.service_point_address} (ID {order.order.service_point_id},{' '}
            {order.order.service_point_country})
          </p>
        )}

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