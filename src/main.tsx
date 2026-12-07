import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Enable theme transitions after first render (avoid flash on load)
if (typeof document !== 'undefined') {
  document.documentElement.classList.add('theme-transition');
}

