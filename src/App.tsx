import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import Home from "./pages/Home";
import Explorer from "./pages/Explorer";
import RestaurantPage from "./pages/RestaurantPage";
import Community from "./pages/Community";
import { Orders, OrderDetail } from "./pages/Orders";
import Cart from "./pages/Cart";
import Profile from "./pages/Profile";
import AuthPage from "./pages/AuthPage";
import Console from "./pages/Console";
import Admin from "./pages/Admin";
import Courier from "./pages/Courier";
import Discover from "./pages/Discover";
import Experiences from "./pages/Experiences";

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
        <Route path="explorer" element={<Explorer />} />
        <Route path="decouvrir" element={<Discover />} />
        <Route path="experiences" element={<Experiences />} />
        <Route path="restaurant/:slug" element={<RestaurantPage />} />
        <Route path="communaute" element={<Community />} />
        <Route path="commandes" element={<Orders />} />
        <Route path="commandes/:code" element={<OrderDetail />} />
        <Route path="panier" element={<Cart />} />
        <Route path="profil" element={<Profile />} />
        <Route path="connexion" element={<AuthPage />} />
        <Route path="console" element={<Console />} />
        <Route path="admin" element={<Admin />} />
        <Route path="livreur" element={<Courier />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
