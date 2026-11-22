import { createContext, useContext, useEffect, useState, useRef } from "react";
import authApi from "../services/auth-api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const sessionCheckStarted = useRef(false);

  useEffect(() => {
    if (sessionCheckStarted.current) return;

    sessionCheckStarted.current = true;

    const checkSession = async () => {
      try {
        const data = await authApi.refresh();
        setUser(data.user);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkSession();
  }, []);

  const login = async (email, password) => {
    const data = await authApi.login(email, password);

 console.log("USER FROM LOGIN:", data.user);

    setUser(data.user);
    return data.user;
  };

  const refreshUser = async () => {
    const data = await authApi.refresh();

 console.log("USER FROM LOGIN:", data.user);

    setUser(data.user);
    return data.user;
  };

  const register = async (username, email, password) => {
    return await authApi.register(username, email, password);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  };

  const value = {
    user,
    refreshUser,
    loading,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === "admin",
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth måste användas inom AuthProvider.");
  }

  return context;
}
