// React
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// React Router
import { BrowserRouter } from 'react-router';

// Styles
import './index.css';
import './styles/layout.css';
import './styles/theme.css';

// Main app
import App from './App.jsx';

// Render the application
createRoot(document.getElementById('root')).render(
  <StrictMode>

    {/* Enable routing throughout the app */}
    <BrowserRouter>
      <App />
    </BrowserRouter>

  </StrictMode>,
);