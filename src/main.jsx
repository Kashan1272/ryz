import React, { Suspense, lazy } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';

// /register without a link token -> the homepage section that explains how to get one.
if (window.location.pathname.replace(/\/+$/, '') === '/register') window.history.replaceState(null, '', '/#join');

const path = window.location.pathname.replace(/\/+$/, '');

// Separate bundles: visitors never download the admin panel.
const Page = lazy(() => {
  if (path.startsWith('/admin')) return import('./admin/AdminApp.jsx');
  if (path.startsWith('/ticket/')) return import('./ticket/TicketPage.jsx');
  if (path.startsWith('/register/')) return import('./register/RegisterPage.jsx');
  return import('./App.jsx');
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  </React.StrictMode>
);
