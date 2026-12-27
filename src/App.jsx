import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import './App.css';

import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import { ToastProvider } from "./context/ToastContext";

const Home = lazy(() => import('./pages/Home/Home'));
const Sign = lazy(() => import('./pages/Auth/Sign'));
const Login = lazy(() => import('./pages/Auth/Login'));
const Profile = lazy(() => import('./pages/Profile/Profile'));
const BuySell = lazy(() => import('./pages/Marketplace/BuySell'));
const SellItem = lazy(() => import('./pages/Marketplace/SellItem'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetail/ProductDetailPage'));
const Rent = lazy(() => import('./pages/Rent/Rent'));
const RentItem = lazy(() => import('./pages/Rent/RentItem'));
const LostFound = lazy(() => import('./pages/LostFound/LostFound'));
const LostFoundItem = lazy(() => import('./pages/LostFound/LostFoundItem'));
const Wishlist = lazy(() => import("./pages/Wishlist/Wishlist"));
const OrderTracking = lazy(() => import("./pages/Orders/OrderTracking"));
const AdminDashboard = lazy(() => import("./pages/Admin/AdminDashboard"));

function PageFallback() {
  return (
    <div style={{ padding: '4rem 1.5rem', textAlign: 'center', color: 'var(--text-muted, #64748b)' }}>
      Loading...
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <Navbar />

        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/sign" element={<Sign />} />
            <Route path="/login" element={<Login />} />

            <Route path="/marketplace" element={<BuySell />} />
            <Route path="/marketplace/:id" element={<ProductDetailPage />} />
            <Route path="/rent" element={<Rent />} />
            <Route path="/rent-item" element={<RentItem />} />
            <Route path="/lostfound" element={<LostFound />} />
            <Route path="/lostfound-item" element={<LostFoundItem />} />
            <Route path="/wishlist" element={<Wishlist />} />
            <Route path="/orders" element={<OrderTracking />} />
            <Route path="/admin" element={<AdminDashboard />} />

            <Route element={<ProtectedRoute />}>
              <Route path="/profile" element={<Profile />} />
              <Route path="/sell-item" element={<SellItem />} />
            </Route>
          </Routes>
        </Suspense>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
