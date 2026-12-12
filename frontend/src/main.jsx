import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppDataProvider } from './context/AppDataContext';
import './index.css';

// This composition component is intentionally local to the application entry point.
// eslint-disable-next-line react-refresh/only-export-components
function SessionDataProvider({ children }) {
  const { user } = useAuth();
  // Remounting on an account change ensures in-memory student data cannot
  // carry over while the new account's browser-scoped data is loaded.
  return <AppDataProvider key={user?.id || 'anonymous'}>{children}</AppDataProvider>;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SessionDataProvider>
          <App />
        </SessionDataProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
