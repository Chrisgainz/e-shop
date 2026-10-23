import { BrowserRouter, Routes, Route } from "react-router-dom";
import { CartProvider } from "./context/CartContext";

import HomePage from "./pages/HomePage";
import ProductPage from "./pages/ProductPage";
import AdminProductDetailsPage from "./pages/AdminProductDetailsPage";
import AdminProductsPage from "./pages/AdminProductsPage";
import AdminOrdersPage from "./pages/AdminOrdersPage";
import AdminOrderDetailsPage from "./pages/AdminOrderDetailsPage";
import AdminDashboard from "./pages/AdminDashboard";
import AdminCreateProductPage from "./pages/AdminCreateProductPage";
import AdminProductImportPage from "./pages/AdminProductImportPage";
import SearchPage from "./pages/SearchPage";
import ReturnPage from './pages/ReturnPage';

import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import ProductsPage from "./pages/ProductsPage";

import Navbar from "./components/Navbar";
import Header from "./components/Header";
import Footer from "./components/Footer";

function App() {
  return (
    <BrowserRouter>
      <CartProvider>
        <div className="app">
          <Header />
          <main className="main">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/products/:id" element={<ProductPage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route
                path="/admin/products/new"
                element={<AdminCreateProductPage />}
              />
              <Route
                path="/admin/products/import"
                element={<AdminProductImportPage />}
              />
              <Route
                path="/admin/products/:id"
                element={<AdminProductDetailsPage />}
              />
              <Route path="/admin/products" element={<AdminProductsPage />} />
              <Route path="/admin/orders" element={<AdminOrdersPage />} />
              <Route
                path="/admin/orders/:id"
                element={<AdminOrderDetailsPage />}
              />
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/return" element={<ReturnPage />} />
              
            </Routes>
          </main>
          <Footer />
        </div>
      </CartProvider>
    </BrowserRouter>
  );
}

export default App;
