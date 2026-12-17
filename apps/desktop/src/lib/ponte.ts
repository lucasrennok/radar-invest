// Ponte entre a tela e o sistema. No Electron vem do preload; no navegador, de ponteWeb (localStorage, WebSocket, Notification).
import { ponteWeb } from './ponteWeb';
export interface ConfigLocal {
  servidor: string;
  minimizarNaBandeja: boolean;
  iniciarComWindows: boolean;
  notificacoesNativas: boolean;
  idioma: 'pt' | 'en';
  modo: 'escuro' | 'claro' | 'sistema';
  tema: 'radar' | 'terminal' | 'aurora' | 'areia' | 'oceano';
}

export interface Ponte {
  config: { ler(): Promise<ConfigLocal>; salvar(p: Partial<ConfigLocal>): Promise<ConfigLocal> };
  sessao: { ler(): Promise<string | null>; salvar(d: string | null): Promise<void> };
  tempoReal: {
    conectar(url: string): Promise<void>;
    desconectar(): Promise<void>;
    aoReceber(fn: (e: { tipo: string; dados: unknown }) => void): () => void;
    aoCair(fn: (codigo: number) => void): () => void;
  };
  aoNavegar(fn: (rota: string) => void): () => void;
  limparDadosDoComputador(): Promise<void>;
  limparCache(): Promise<boolean>;
  info(): Promise<{ versao: string; plataforma: string; pastaDados: string }>;
  testarNotificacao(): Promise<void>;
}

declare global {
  interface Window {
    radar?: Ponte;
  }
}

function ponteEmMemoria(): Ponte {
  let config: ConfigLocal = {
    servidor: 'http://127.0.0.1:3333',
    minimizarNaBandeja: true,
    iniciarComWindows: false,
    notificacoesNativas: true,
    idioma: 'pt',
    modo: 'escuro',
    tema: 'radar',
  };
  let sessao: string | null = null;
  const nada = () => () => undefined;
  return {
    config: { ler: async () => config, salvar: async (p) => (config = { ...config, ...p }) },
    sessao: { ler: async () => sessao, salvar: async (d) => void (sessao = d) },
    tempoReal: { conectar: async () => undefined, desconectar: async () => undefined, aoReceber: nada, aoCair: nada },
    aoNavegar: nada,
    limparDadosDoComputador: async () => {
      sessao = null;
    },
    limparCache: async () => true,
    info: async () => ({ versao: 'dev', plataforma: 'web', pastaDados: '-' }),
    testarNotificacao: async () => undefined,
  };
}

/** 'desktop' no app Electron, 'web' no navegador. */
export const ambiente: 'desktop' | 'web' = window.radar ? 'desktop' : 'web';

export const ponte: Ponte = window.radar ?? (typeof localStorage !== 'undefined' ? ponteWeb() : ponteEmMemoria());
