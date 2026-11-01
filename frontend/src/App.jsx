import { BrowserRouter, Routes, Route } from "react-router-dom";
import { CartProvider } from "./context/CartContext";
import AdminAuth from "./components/AdminAuth";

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
import ReturnPage from "./pages/ReturnPage";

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
                element={
                  <AdminAuth>
                    <AdminCreateProductPage />
                  </AdminAuth>
                }
              />
              <Route
                path="/admin/products/import"
                element={
                  <AdminAuth>
                    <AdminProductImportPage />
                  </AdminAuth>
                }
              />
              <Route
                path="/admin/products/:id"
                element={
                  <AdminAuth>
                    <AdminProductDetailsPage />
                  </AdminAuth>
                }
              />
              <Route
                path="/admin/products"
                element={
                  <AdminAuth>
                    <AdminProductsPage />
                  </AdminAuth>
                }
              />
              <Route
                path="/admin/orders/:id"
                element={
                  <AdminAuth>
                    <AdminOrderDetailsPage />
                  </AdminAuth>
                }
              />
              <Route
                path="/admin/orders"
                element={
                  <AdminAuth>
                    <AdminOrdersPage />
                  </AdminAuth>
                }
              />
              <Route
                path="/admin"
                element={
                  <AdminAuth>
                    <AdminDashboard />
                  </AdminAuth>
                }
              />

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
