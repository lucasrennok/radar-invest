import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ProvedorDialogo } from './componentes/Dialogo';
import { ProvedorApp } from './lib/contexto';
import './estilo.css';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <ProvedorApp>
      <ProvedorDialogo>
        <App />
      </ProvedorDialogo>
    </ProvedorApp>
  </StrictMode>,
);
