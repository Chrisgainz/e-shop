import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { CartProvider } from "./context/CartContext";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";

import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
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
import GoogleCallbackPage from "./pages/GoogleCallbackPage";
import MyOrdersPage from "./pages/MyOrdersPage";
import MyAccountPage from "./pages/MyAccountPage";

import CartPage from "./pages/CartPage";
import CheckoutPage from "./pages/CheckoutPage";
import ProductsPage from "./pages/ProductsPage";

import Header from "./components/Header";
import Footer from "./components/Footer";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <div className="app">
            <Header />
            <main className="main">
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/products/:id" element={<ProductPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/search" element={<SearchPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route
                  path="/google/callback"
                  element={<GoogleCallbackPage />}
                />
                <Route path="/register" element={<RegisterPage />} />

                <Route
                  path="/my-account/my-orders"
                  element={
                    <ProtectedRoute>
                      <MyOrdersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/my-account"
                  element={
                    <ProtectedRoute>
                      <MyAccountPage />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="/admin/products/new"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminCreateProductPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/products/import"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminProductImportPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/products/:id"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminProductDetailsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/products"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminProductsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/orders/:id"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminOrderDetailsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/orders"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminOrdersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />

                <Route path="/cart" element={<CartPage />} />
                <Route path="/checkout" element={<CheckoutPage />} />
                <Route path="/return" element={<ReturnPage />} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
