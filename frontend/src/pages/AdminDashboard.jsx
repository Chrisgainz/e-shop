import React from 'react'
import { Link } from 'react-router-dom';
import styles from './AdminDashboard.module.css'

const AdminDashboard = () => {
  return (
    <main className={styles.adminDashboard}>

      <h1>Admin Dashboard</h1>

      <nav className={styles.adminNav}>

        <Link to="/admin/products">Hantera produkter</Link>
        <Link to="/admin/orders">Hantera ordrar</Link>
        <Link to="/admin/products/new"> Lägg till produkt</Link>
        <Link to="/admin/products/import">Importera produkter</Link>

      </nav>
      
    </main>
  )
}

export default AdminDashboard