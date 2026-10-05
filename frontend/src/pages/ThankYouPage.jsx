import React from 'react'
import { Link } from 'react-router-dom';
import styles from './ThankYouPage.module.css'

const ThankYouPage = () => {
  return (
    <main className={styles.thankYouPage}>

      <h1>Thank You!</h1>

      <p>Your order has been placed successfully.</p>

      <Link to="/"
        className={styles.continueButton}>
        Continue shopping</Link>
    </main>
  )
}

export default ThankYouPage