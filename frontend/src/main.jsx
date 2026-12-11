import React from 'react';
import { createRoot } from 'react-dom/client';
import CentralManager from './components/CentralManager.jsx';
import './components/central-manager.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><CentralManager /></React.StrictMode>
);
