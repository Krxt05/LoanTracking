import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// ป้องกัน ChunkLoadError หลัง deploy เวอร์ชันใหม่: รีโหลดอัตโนมัติ 1 ครั้งเมื่อออนไลน์
window.addEventListener('vite:preloadError', (event) => {
  if (!navigator.onLine) return;
  const key = 'lt_chunk_reload_ts';
  const last = Number(sessionStorage.getItem(key) || '0');
  if (Date.now() - last > 15_000) {
    event.preventDefault();
    sessionStorage.setItem(key, String(Date.now()));
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
