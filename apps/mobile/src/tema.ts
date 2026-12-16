// Temas do app: 5 templates, cada um com versão clara e escura. Os componentes pegam cores e estilos com useTema().
import { createContext, useContext } from 'react';
import { StyleSheet } from 'react-native';

export type NomeTema = 'radar' | 'terminal' | 'aurora' | 'areia' | 'oceano';
export type Modo = 'escuro' | 'claro' | 'sistema';

export interface Cores {
  fundo: string;
  fundo2: string;
  fundo3: string;
  linha: string;
  texto: string;
  texto2: string;
  destaque: string;
  sobreDestaque: string;
  alta: string;
  baixa: string;
  atencao: string;
  raio: number;
  fonte?: string;
}

const PALETAS: Record<NomeTema, { escuro: Cores; claro: Cores }> = {
  radar: {
    escuro: {
      fundo: '#0d1117',
      fundo2: '#161b22',
      fundo3: '#1f2630',
      linha: '#2a313c',
      texto: '#e6edf3',
      texto2: '#8b949e',
      destaque: '#4f9dff',
      sobreDestaque: '#ffffff',
      alta: '#2fbf71',
      baixa: '#f0524f',
      atencao: '#e3b341',
      raio: 12,
    },
    claro: {
      fundo: '#f6f8fa',
      fundo2: '#ffffff',
      fundo3: '#eef1f5',
      linha: '#d0d7de',
      texto: '#1f2328',
      texto2: '#59636e',
      destaque: '#0969da',
      sobreDestaque: '#ffffff',
      alta: '#1a7f37',
      baixa: '#cf222e',
      atencao: '#9a6700',
      raio: 12,
    },
  },
  terminal: {
    escuro: {
      fundo: '#000000',
      fundo2: '#0a0f0a',
      fundo3: '#111a11',
      linha: '#1f3a1f',
      texto: '#c8ffc8',
      texto2: '#6fa36f',
      destaque: '#ffb000',
      sobreDestaque: '#000000',
      alta: '#39ff14',
      baixa: '#ff3b3b',
      atencao: '#ffb000',
      raio: 2,
      fonte: 'monospace',
    },
    claro: {
      fundo: '#f4f1e8',
      fundo2: '#fffdf6',
      fundo3: '#ece7d8',
      linha: '#cfc6ad',
      texto: '#1d2a1d',
      texto2: '#5d6b5d',
      destaque: '#a35f00',
      sobreDestaque: '#ffffff',
      alta: '#0b7a2a',
      baixa: '#b3261e',
      atencao: '#a35f00',
      raio: 2,
      fonte: 'monospace',
    },
  },
  aurora: {
    escuro: {
      fundo: '#120f1f',
      fundo2: '#1b1730',
      fundo3: '#252042',
      linha: '#352e5c',
      texto: '#ece8ff',
      texto2: '#9d95c9',
      destaque: '#b388ff',
      sobreDestaque: '#1b1033',
      alta: '#3ee0a1',
      baixa: '#ff5d8f',
      atencao: '#ffcb6b',
      raio: 18,
    },
    claro: {
      fundo: '#f7f5ff',
      fundo2: '#ffffff',
      fundo3: '#efeaff',
      linha: '#ddd5fb',
      texto: '#241d45',
      texto2: '#6b6394',
      destaque: '#7c4dff',
      sobreDestaque: '#ffffff',
      alta: '#0f9d6e',
      baixa: '#d6336c',
      atencao: '#b7791f',
      raio: 18,
    },
  },
  areia: {
    escuro: {
      fundo: '#1a1612',
      fundo2: '#231e18',
      fundo3: '#2e2720',
      linha: '#3f352b',
      texto: '#f3e9dc',
      texto2: '#b3a38f',
      destaque: '#f08c3a',
      sobreDestaque: '#1a1612',
      alta: '#7fbf5a',
      baixa: '#e5534b',
      atencao: '#e3b341',
      raio: 12,
    },
    claro: {
      fundo: '#faf6ef',
      fundo2: '#fffdf9',
      fundo3: '#f2eadd',
      linha: '#e2d5c0',
      texto: '#2b2218',
      texto2: '#7a6a55',
      destaque: '#c75b12',
      sobreDestaque: '#ffffff',
      alta: '#3f7d20',
      baixa: '#c0392b',
      atencao: '#9a6700',
      raio: 12,
    },
  },
  oceano: {
    escuro: {
      fundo: '#07131c',
      fundo2: '#0c1d2a',
      fundo3: '#12293a',
      linha: '#1c3a50',
      texto: '#e2f1fb',
      texto2: '#86a9bf',
      destaque: '#22c3d6',
      sobreDestaque: '#04202a',
      alta: '#2fd08a',
      baixa: '#ff6b6b',
      atencao: '#f4c15d',
      raio: 14,
    },
    claro: {
      fundo: '#f2f8fb',
      fundo2: '#ffffff',
      fundo3: '#e6f1f6',
      linha: '#c9dde8',
      texto: '#0f2a3a',
      texto2: '#557386',
      destaque: '#0a7f91',
      sobreDestaque: '#ffffff',
      alta: '#13854f',
      baixa: '#c93c3c',
      atencao: '#9a6700',
      raio: 14,
    },
  },
};

export const TEMAS: { id: NomeTema; nome: string; descricao: string }[] = [
  { id: 'radar', nome: 'Radar', descricao: 'Azul, o visual padrão' },
  { id: 'terminal', nome: 'Terminal', descricao: 'Estilo terminal financeiro, fonte monoespaçada' },
  { id: 'aurora', nome: 'Aurora', descricao: 'Roxo e rosa, cantos arredondados' },
  { id: 'areia', nome: 'Areia', descricao: 'Tons quentes, leitura confortável' },
  { id: 'oceano', nome: 'Oceano', descricao: 'Azul-petróleo e ciano' },
];

export function paleta(tema: NomeTema, escuro: boolean): Cores {
  const p = PALETAS[tema] ?? PALETAS.radar;
  return escuro ? p.escuro : p.claro;
}

export function criarEstilos(c: Cores) {
  const fonte = c.fonte ? { fontFamily: c.fonte } : null;
  return StyleSheet.create({
    tela: { flex: 1, backgroundColor: c.fundo },
    conteudo: { padding: 16, gap: 12, paddingBottom: 32 },
    titulo: { color: c.texto, fontSize: 22, fontWeight: '700', ...fonte },
    subtitulo: { color: c.texto, fontSize: 16, fontWeight: '600', ...fonte },
    texto: { color: c.texto, fontSize: 15, ...fonte },
    secundario: { color: c.texto2, fontSize: 13, ...fonte },
    cartao: { backgroundColor: c.fundo2, borderColor: c.linha, borderWidth: 1, borderRadius: c.raio, padding: 14, gap: 8 },
    linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    entrada: {
      backgroundColor: c.fundo3,
      borderColor: c.linha,
      borderWidth: 1,
      borderRadius: Math.min(c.raio, 10),
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: c.texto,
      fontSize: 15,
      ...fonte,
    },
    botao: {
      backgroundColor: c.fundo3,
      borderColor: c.linha,
      borderWidth: 1,
      borderRadius: Math.min(c.raio, 10),
      paddingVertical: 11,
      paddingHorizontal: 14,
      alignItems: 'center',
    },
    botaoPrimario: { backgroundColor: c.destaque, borderColor: c.destaque },
    botaoPerigo: { borderColor: c.baixa },
    textoBotao: { color: c.texto, fontWeight: '600', ...fonte },
    erro: { color: c.baixa, ...fonte },
    item: { paddingVertical: 10, borderBottomColor: c.linha, borderBottomWidth: StyleSheet.hairlineWidth },
  });
}

export type Estilos = ReturnType<typeof criarEstilos>;
export interface Tema {
  cores: Cores;
  e: Estilos;
  escuro: boolean;
  corVariacao: (v: number | null | undefined) => string;
}

export function montarTema(nome: NomeTema, escuro: boolean): Tema {
  const cores = paleta(nome, escuro);
  return {
    cores,
    e: criarEstilos(cores),
    escuro,
    corVariacao: (v) => (v == null || v === 0 ? cores.texto2 : v > 0 ? cores.alta : cores.baixa),
  };
}

export const ContextoTema = createContext<Tema>(montarTema('radar', true));
export const useTema = () => useContext(ContextoTema);
