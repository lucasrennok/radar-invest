import { useCallback, useEffect, useRef, useState } from 'react';

/** Carrega dados assíncronos com estados de carregando/erro e opção de recarregar (e atualizar sozinho). */
export function useCarregar<T>(buscar: () => Promise<T>, deps: unknown[], atualizarACadaMs?: number) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;

  const recarregar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCarregando(true);
    try {
      setDados(await buscarRef.current());
      setErro(null);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Erro inesperado.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void recarregar();
    if (!atualizarACadaMs) return;
    const id = setInterval(() => void recarregar(true), atualizarACadaMs);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { dados, erro, carregando, recarregar, setDados };
}

/** Converte "1.234,56" ou "1234.56" em número. */
export function lerNumero(texto: string): number {
  const limpo = texto.trim().replace(/\s/g, '');
  const normal = limpo.includes(',') ? limpo.replace(/\./g, '').replace(',', '.') : limpo;
  const n = Number(normal);
  return Number.isFinite(n) ? n : NaN;
}
