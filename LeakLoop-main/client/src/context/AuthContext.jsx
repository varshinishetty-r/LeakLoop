import React, { createContext, useContext, useState, useEffect } from 'react';
import { getMe, login as apiLogin } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('leakloop_token'));
  const [loading, setLoading] = useState(true);
  const [currentInterface, setCurrentInterface] = useState(() => {
    return localStorage.getItem('leakloop_interface') || 'user';
  });

  useEffect(() => {
    async function loadUser() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const data = await getMe();
        setUser(data.user);
        // Sync interface with loaded user if not already set
        if (data.user.role === 'admin' && currentInterface === 'user') {
          // keep whatever was stored or sync
        }
      } catch (err) {
        console.warn('Stored token is invalid or expired:', err);
        localStorage.removeItem('leakloop_token');
        setToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, [token]);

  async function login(email, password) {
    const data = await apiLogin(email, password);
    localStorage.setItem('leakloop_token', data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }

  function logout() {
    localStorage.removeItem('leakloop_token');
    setToken(null);
    setUser(null);
  }

  // Quick switch interface mode
  async function switchInterface(targetInterface) {
    setCurrentInterface(targetInterface);
    localStorage.setItem('leakloop_interface', targetInterface);

    if (targetInterface === 'user') {
      // In User interface, clear staff token so only public user actions show
      logout();
    } else if (targetInterface === 'staff') {
      // Ensure user is signed in as plumber
      if (user?.role !== 'plumber') {
        try {
          await login('plumber1@leakloop.campus', 'plumber123');
        } catch (err) {
          console.error('Failed to auto-sign in as plumber:', err);
        }
      }
    } else if (targetInterface === 'admin') {
      // Ensure user is signed in as admin
      if (user?.role !== 'admin') {
        try {
          await login('admin@leakloop.campus', 'admin123');
        } catch (err) {
          console.error('Failed to auto-sign in as admin:', err);
        }
      }
    }
  }

  // Switch between Plumber 1 and Plumber 2
  async function switchPlumber(plumberEmail) {
    try {
      await login(plumberEmail, 'plumber123');
      setCurrentInterface('staff');
      localStorage.setItem('leakloop_interface', 'staff');
    } catch (err) {
      console.error('Failed to switch plumber:', err);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        token,
        loading,
        currentInterface,
        switchInterface,
        switchPlumber,
        login,
        logout,
        isAdmin: user?.role === 'admin',
        isPlumber: user?.role === 'plumber'
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
