import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/red-hat-display/wght.css';
import '@fontsource-variable/red-hat-text/wght.css';
import '@fontsource-variable/noto-sans-tamil/wght.css';
import './index.css';
import App from './App';

// Pages load their own data, so the browser cannot guess where to scroll.
history.scrollRestoration = 'manual';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
