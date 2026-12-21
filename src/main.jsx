import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
// Font dibundel lokal (tidak bergantung pada Google Fonts)
import '@fontsource-variable/inter';
import '@fontsource/bebas-neue';
import './styles.css';
import './theme.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
