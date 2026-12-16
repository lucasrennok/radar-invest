import { useEffect, useState } from 'react';

/** Roteador mínimo por hash (#/ativo/PETR4): funciona com file:// no app empacotado. */
export function useRota(): string {
  const [rota, setRota] = useState(() => window.location.hash.slice(1) || '/');
  useEffect(() => {
    const aoMudar = () => setRota(window.location.hash.slice(1) || '/');
    window.addEventListener('hashchange', aoMudar);
    return () => window.removeEventListener('hashchange', aoMudar);
  }, []);
  return rota;
}

export function ir(rota: string): void {
  window.location.hash = rota;
}
