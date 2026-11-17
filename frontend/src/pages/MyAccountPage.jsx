import React from "react";
import { Link } from "react-router-dom";
import styles from "./MyAccountPage.module.css";


const MyAccountPage = () => {
  return (
    <main className={styles.myAccountPage}>
      <h1>Mina sidor</h1>

      <div className={styles.accountLinks}>
        <Link to="/my-account/details">Mina uppgifter</Link>

        <Link to="/my-account/my-orders">Mina ordrar</Link>
      </div>
    </main>
  );
};

export default MyAccountPage;
