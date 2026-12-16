import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);
const AUTH_KEY = 'qa-hub-auth';

function isTokenExpired(token) {
  if (!token) return true;
  try {
    const payloadBase64 = token.split('.')[1];
    const decodedJson = atob(payloadBase64);
    const decoded = JSON.parse(decodedJson);
    if (!decoded.exp) return false;
    return Date.now() >= decoded.exp * 1000;
  } catch (e) {
    return true;
  }
}

function parseSession(saved) {
  try {
    const session = JSON.parse(saved);
    return session?.token && !isTokenExpired(session.token) ? session : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => {
    const session = parseSession(localStorage.getItem(AUTH_KEY));
    if (!session) localStorage.removeItem(AUTH_KEY);
    return session;
  });

  useEffect(() => {
    function syncSession(event) {
      if (event.storageArea === localStorage && (event.key === AUTH_KEY || event.key === null)) {
        setAuth(parseSession(localStorage.getItem(AUTH_KEY)));
      }
    }
    window.addEventListener('storage', syncSession);
    return () => window.removeEventListener('storage', syncSession);
  }, []);

  async function login(email, password) {
    const data = await api.post('/auth/login', { email, password });
    
    // GUARDAR EN STORAGE ANTES DE CAMBIAR EL ESTADO
    if (data?.token) {
      localStorage.setItem(AUTH_KEY, JSON.stringify(data));
      setAuth(data);
    }
    return data;
  }

  function logout() {
    localStorage.removeItem(AUTH_KEY);
    setAuth(null);
    window.location.href = '/login';
  }

  useEffect(() => {
    if (auth?.token && isTokenExpired(auth.token)) {
      logout();
    }
  }, [auth]);

  return (
    <AuthContext.Provider value={{ auth, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
