import React from 'react'
import { Link } from 'react-router-dom';
import styles from './AdminDashboard.module.css'

const AdminDashboard = () => {
  return (
    <main className={styles.adminDashboard}>

      <h1>Admin Dashboard</h1>

      <nav className={styles.adminNav}>

        <Link to="/admin/products">Manage Products</Link>
        <Link to="/admin/orders">Manage Orders</Link>
        <Link to="/admin/products/new"> Add Product</Link>
        <Link to="/admin/products/import">Import Products</Link>

      </nav>
      
    </main>
  )
}

export default AdminDashboard