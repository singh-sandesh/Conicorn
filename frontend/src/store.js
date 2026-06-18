import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { api } from "./lib/api";

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [clients, setClients] = useState([]);
  const [activeClientId, setActiveClientId] = useState(
    localStorage.getItem("conicorn_client") || null
  );

  const loadClients = useCallback(async () => {
    try {
      const { data } = await api.get("/clients");
      setClients(data);
      if (!activeClientId && data.length) {
        setActiveClientId(data[0].id);
        localStorage.setItem("conicorn_client", data[0].id);
      }
    } catch (e) {}
  }, [activeClientId]);

  useEffect(() => {
    const token = localStorage.getItem("conicorn_token");
    if (!token) { setLoading(false); return; }
    api.get("/auth/me")
      .then(({ data }) => { setUser(data); return loadClients(); })
      .catch(() => localStorage.removeItem("conicorn_token"))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line

  const login = async (token, u) => {
    localStorage.setItem("conicorn_token", token);
    setUser(u);
    await loadClients();
  };

  const logout = () => {
    localStorage.removeItem("conicorn_token");
    localStorage.removeItem("conicorn_client");
    setUser(null);
    window.location.href = "/login";
  };

  const selectClient = (id) => {
    setActiveClientId(id);
    localStorage.setItem("conicorn_client", id);
  };

  const activeClient = clients.find((c) => c.id === activeClientId) || clients[0];

  return (
    <Ctx.Provider value={{ user, loading, clients, activeClient, activeClientId: activeClient?.id,
      login, logout, selectClient, loadClients, setClients }}>
      {children}
    </Ctx.Provider>
  );
}
