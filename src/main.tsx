import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { runRollover } from './store/actions';
import { initStore } from './store/store';
import './styles/app.css';

const root = createRoot(document.getElementById('root')!);
root.render(<div className="loading">Loading your tracker…</div>);

initStore()
  .then(() => {
    runRollover();
    root.render(<StrictMode><App /></StrictMode>);
  })
  .catch((e) => {
    root.render(<div className="loading">Could not open storage: {String(e)}</div>);
  });
