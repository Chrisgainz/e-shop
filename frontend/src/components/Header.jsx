import React from 'react'
import styles from './Header.module.css';
import Navbar from './Navbar';
import { Link } from 'react-router-dom'

const Header = () => {
  return (

    <header className={styles.header}>

      <div className={styles.headerTop}>

        <Link to="/" className={styles.logoLink}>
          <img
            src="/images/swole_logo.png"
            alt="SWOLE"
            className={styles.logo}
          />
        </Link>

        <Navbar />

        <Link to="/cart" className={styles.cart}>
          Cart 🛒
        </Link>

      </div>

    </header>
  )
}

export default Header