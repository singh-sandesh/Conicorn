import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import { AppProvider, useApp } from "./store";
import AppLayout from "./pages/AppLayout";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Roas from "./pages/Roas";
import Conversations from "./pages/Conversations";
import Recoveries from "./pages/Recoveries";
import Reports from "./pages/Reports";
import Creative from "./pages/Creative";
import Alerts from "./pages/Alerts";
import Clients from "./pages/Clients";
import Onboarding from "./pages/Onboarding";
import Pnl from "./pages/Pnl";
import Settings from "./pages/Settings";
import Portal from "./pages/Portal";
import Onboard from "./pages/Onboard";

function Protected({ children }) {
  const { user, loading } = useApp();
  if (loading) return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center",
    color: "var(--text-secondary)" }}>Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Toaster theme="dark" position="bottom-right" toastOptions={{
          style: { background: "var(--bg-elevated)", border: "1px solid var(--border-default)",
            color: "var(--text-primary)" } }} />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/portal/:token" element={<Portal />} />
          <Route path="/onboard/:token" element={<Onboard />} />
          <Route path="/app" element={<Protected><AppLayout /></Protected>}>
            <Route index element={<Navigate to="/app/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="roas" element={<Roas />} />
            <Route path="conversations" element={<Conversations />} />
            <Route path="recoveries" element={<Recoveries />} />
            <Route path="reports" element={<Reports />} />
            <Route path="creative" element={<Creative />} />
            <Route path="alerts" element={<Alerts />} />
            <Route path="clients" element={<Clients />} />
            <Route path="onboarding" element={<Onboarding />} />
            <Route path="pnl" element={<Pnl />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
