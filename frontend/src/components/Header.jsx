import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import styles from "./Header.module.css";
import Navbar from "./Navbar";

const Header = () => {
  const [searchText, setSearchText] = useState("");
  const navigate = useNavigate();

  const handleSearch = (event) => {
    event.preventDefault();

    const query = searchText.trim();

    if (query) {
      navigate(`/search?q=${encodeURIComponent(query)}`);
    }
  };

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

        <form className={styles.searchForm} onSubmit={handleSearch}>
          <button type="submit" aria-label="Search"></button>

          <input
            type="search"
            placeholder="Sök produkter..."
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            aria-label="Search products"
          />
        </form>

        <Navbar />

        <Link to="/cart" className={styles.cart}>
          Varukorg 🛒
        </Link>
      </div>
    </header>
  );
};

export default Header;
