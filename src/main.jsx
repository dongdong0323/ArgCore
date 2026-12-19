import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '../argument-workshop/assets/site.css';
import '../argument-workshop/assets/style.css';
import '../argument-workshop/assets/theme.css';
import './boot.css';

createRoot(document.getElementById('root')).render(<App />);
