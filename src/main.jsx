import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles/theme.css';
import './styles/base.css';
import './styles/account.css';
import './styles/discovery.css';
import './styles/player-features.css';
import './styles/activity.css';
import './styles/vendor-workspace.css';
import './styles/native-parity.css';
import './styles/workspace-shell.css';
import './styles/features.css';
import './styles/icons.css';
import './styles/mobile-responsive.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode><BrowserRouter><App /></BrowserRouter></React.StrictMode>,
);
