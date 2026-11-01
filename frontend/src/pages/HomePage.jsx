import React from 'react'
import { Link } from 'react-router-dom'
import styles from './HomePage.module.css'

const HomePage = () => {
  return (
    <main className={styles.homePage}>
      <section className={styles.bgImgSection}>
        
          <Link to="/products"
            className={styles.productsButton}
          >Handla kosttillskott
          </Link>

      </section>
    </main>
  )
}

export default HomePage