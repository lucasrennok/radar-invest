// Aplica tema (template de cores) e modo claro/escuro/sistema no <html>.
import type { ConfigLocal } from './ponte';

export const TEMAS: { id: ConfigLocal['tema']; nome: string; descricao: string; cores: [string, string, string, string] }[] = [
  { id: 'radar', nome: 'Radar', descricao: 'Azul, o visual padrão', cores: ['#0d1117', '#4f9dff', '#2fbf71', '#f0524f'] },
  {
    id: 'terminal',
    nome: 'Terminal',
    descricao: 'Estilo terminal financeiro, fonte monoespaçada',
    cores: ['#000000', '#ffb000', '#39ff14', '#ff3b3b'],
  },
  { id: 'aurora', nome: 'Aurora', descricao: 'Roxo e rosa, cantos arredondados', cores: ['#120f1f', '#b388ff', '#3ee0a1', '#ff5d8f'] },
  { id: 'areia', nome: 'Areia', descricao: 'Tons quentes, leitura confortável', cores: ['#1a1612', '#f08c3a', '#7fbf5a', '#e5534b'] },
  { id: 'oceano', nome: 'Oceano', descricao: 'Azul-petróleo e ciano', cores: ['#07131c', '#22c3d6', '#2fd08a', '#ff6b6b'] },
];

const consultaEscuro = () => window.matchMedia?.('(prefers-color-scheme: dark)');

export function modoEfetivo(modo: ConfigLocal['modo']): 'claro' | 'escuro' {
  if (modo !== 'sistema') return modo;
  return consultaEscuro()?.matches === false ? 'claro' : 'escuro';
}

/** Aplica agora e, no modo "sistema", acompanha a troca de tema do Windows. Devolve a função para parar de acompanhar. */
export function aplicarAparencia(tema: ConfigLocal['tema'], modo: ConfigLocal['modo']): () => void {
  const raiz = document.documentElement;
  const aplicar = () => {
    raiz.dataset.tema = tema;
    raiz.dataset.modo = modoEfetivo(modo);
  };
  aplicar();
  if (modo !== 'sistema') return () => undefined;
  const mq = consultaEscuro();
  mq?.addEventListener?.('change', aplicar);
  return () => mq?.removeEventListener?.('change', aplicar);
}
