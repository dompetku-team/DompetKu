import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { walletApi, profileApi } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem('user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [wallet, setWallet] = useState(() => {
    const savedUser = localStorage.getItem('user');
    try {
      return savedUser ? JSON.parse(savedUser)?.wallet || null : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setWallet(null);
  }, []);

  const refreshBalance = useCallback(async () => {
    if (!token) return null;
    try {
      const data = await walletApi.getBalance();
      setWallet(data);
      return data;
    } catch (err) {
      if (err?.response?.status === 401) {
        logout();
      }
      return null;
    }
  }, [token, logout]);

  const refreshProfile = useCallback(async () => {
    if (!token) return null;
    try {
      const data = await profileApi.getProfile();
      setUser(data);
      if (data.wallet) {
        setWallet(data.wallet);
      }
      localStorage.setItem('user', JSON.stringify(data));
      return data;
    } catch (err) {
      if (err?.response?.status === 401) {
        logout();
      }
      return null;
    }
  }, [token, logout]);

  useEffect(() => {
    if (token) {
      Promise.all([refreshProfile(), refreshBalance()]).finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [token, refreshProfile, refreshBalance]);

  const login = (userData, userToken) => {
    localStorage.setItem('token', userToken);
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(userToken);
    setUser(userData);
    if (userData.wallet) {
      setWallet(userData.wallet);
    }
  };

  const updateUser = (newUserData) => {
    setUser((prev) => {
      const updated = { ...prev, ...newUserData };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  const value = {
    user,
    token,
    wallet,
    setWallet,
    isAuthenticated: Boolean(token),
    loading,
    login,
    logout,
    refreshBalance,
    refreshProfile,
    updateUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
