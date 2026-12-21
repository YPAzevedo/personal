import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

// No StrictMode: it mounts twice in development, which would build the whole 3D room twice.
createRoot(document.getElementById('root')!).render(<App />);
