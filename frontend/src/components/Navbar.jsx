import React from "react";
import { Link } from "react-router-dom";
import styles from "./Navbar.module.css";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
  const { user } = useAuth();

  return (
    <nav className={styles.navbar}>
      <ul className={styles.navList}>
        <li>
          <Link to="/">Hem</Link>
        </li>
        <li>
          <Link to="/products">Produkter</Link>
        </li>

        {user && (
          <li>
            <Link to="/my-account">Mina sidor</Link>
          </li>
        )}
      </ul>
    </nav>
  );
};

export default Navbar;
