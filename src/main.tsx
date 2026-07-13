import React from 'react';
import ReactDOM from 'react-dom/client';
import DochodkovyVek from './DochodkovyVek';

const el = document.getElementById('rv-app');
if (el && !(el as any).__mounted) {
  (el as any).__mounted = true;
  ReactDOM.createRoot(el).render(
    <React.StrictMode>
      <DochodkovyVek />
    </React.StrictMode>
  );
}
