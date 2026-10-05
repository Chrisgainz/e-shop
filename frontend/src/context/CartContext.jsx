import React from 'react'
import { createContext, useState } from 'react';

export const CartContext = createContext();

export const CartProvider = ({ children }) => {
  const [cart, setCart] = useState([]);

     const addToCart = (product) => {
  

  setCart((prevCart) => {
    const newCart = [...prevCart, product];
    
    return newCart;
  });
};

const clearCart = () => {
    setCart([]);
};

  return (
    <CartContext.Provider value={{ cart, addToCart, clearCart }}>
      {children}
    </CartContext.Provider>
  );
};

