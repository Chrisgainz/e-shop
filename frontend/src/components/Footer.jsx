import React from 'react'
import styles from './Footer.module.css';

const Footer = () => {
  return (
    <footer className={styles.footer}>
      <div className={styles.contentWrapper}>

        <img
          src="/images/swole_logo.png"
          alt="SWOLE"
          className={styles.logo}
        />

        <p className={styles.slogan}></p>

        <p className={styles.copyright}>&copy; 2026 SWOLE. All rights reserved.</p>
      </div>
    </footer>
  )
}

export default Footer