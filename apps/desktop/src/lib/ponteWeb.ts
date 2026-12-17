// Ponte da versão web: faz no navegador o que o processo principal do Electron faz no desktop.
import { configPadrao, mesclarConfig } from '../../electron/configLocal';
import type { ConfigLocal, Ponte } from './ponte';

const CHAVE_CONFIG = 'radar.config';
const CHAVE_SESSAO = 'radar.sessao';

/** Na web publicada, a API fica no mesmo domínio (o Caddy encaminha). Em desenvolvimento, na porta 3333. */
function servidorPadrao(): string {
  const env = import.meta.env.VITE_API_URL as string | undefined;
  if (env) return env;
  if (!import.meta.env.DEV && /^https?:$/.test(window.location.protocol)) return window.location.origin;
  return 'http://127.0.0.1:3333';
}

function ler<T>(chave: string): T | null {
  try {
    const bruto = localStorage.getItem(chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
}

export function ponteWeb(): Ponte {
  const base: ConfigLocal = { ...configPadrao, servidor: servidorPadrao(), minimizarNaBandeja: false };
  let config: ConfigLocal = mesclarConfig(base, ler(CHAVE_CONFIG) ?? {});
  let ws: WebSocket | null = null;
  let encerrado = false;
  const ouvintesEvento = new Set<(e: { tipo: string; dados: unknown }) => void>();
  const ouvintesQueda = new Set<(codigo: number) => void>();

  const notificarNavegador = (titulo: string, corpo: string) => {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const n = new Notification(titulo, { body: corpo, icon: '/icon.png' });
    n.onclick = () => window.focus();
  };

  return {
    config: {
      ler: async () => config,
      salvar: async (p) => {
        config = mesclarConfig(config, p);
        localStorage.setItem(CHAVE_CONFIG, JSON.stringify(config));
        return config;
      },
    },
    sessao: {
      // Fica no localStorage. A CSP do app bloqueia scripts de fora, o que protege contra XSS roubando o token.
      ler: async () => localStorage.getItem(CHAVE_SESSAO),
      salvar: async (d) => {
        if (d === null) localStorage.removeItem(CHAVE_SESSAO);
        else localStorage.setItem(CHAVE_SESSAO, d);
      },
    },
    tempoReal: {
      conectar: async (url) => {
        ws?.close();
        encerrado = false;
        const conexao = new WebSocket(url);
        ws = conexao;
        let pulso: ReturnType<typeof setInterval> | undefined;
        conexao.onopen = () => {
          pulso = setInterval(() => conexao.readyState === WebSocket.OPEN && conexao.send('ping'), 25_000);
        };
        conexao.onmessage = (m) => {
          try {
            const evento = JSON.parse(String(m.data)) as { tipo: string; dados: unknown };
            if (typeof evento?.tipo !== 'string') return;
            ouvintesEvento.forEach((fn) => fn(evento));
            if (evento.tipo === 'notificacao' && config.notificacoesNativas && document.hidden) {
              const d = evento.dados as { titulo?: string; corpo?: string };
              notificarNavegador(String(d.titulo ?? 'Radar Invest'), String(d.corpo ?? ''));
            }
          } catch {
            /* mensagem inválida */
          }
        };
        conexao.onclose = (e) => {
          clearInterval(pulso);
          if (ws === conexao && !encerrado) ouvintesQueda.forEach((fn) => fn(e.code));
        };
      },
      desconectar: async () => {
        encerrado = true;
        ws?.close();
        ws = null;
      },
      aoReceber: (fn) => {
        ouvintesEvento.add(fn);
        return () => ouvintesEvento.delete(fn);
      },
      aoCair: (fn) => {
        ouvintesQueda.add(fn);
        return () => ouvintesQueda.delete(fn);
      },
    },
    aoNavegar: () => () => undefined,
    limparDadosDoComputador: async () => {
      encerrado = true;
      ws?.close();
      localStorage.removeItem(CHAVE_CONFIG);
      localStorage.removeItem(CHAVE_SESSAO);
      sessionStorage.clear();
      if ('caches' in window) for (const k of await caches.keys()) await caches.delete(k);
      window.location.reload();
    },
    limparCache: async () => {
      if ('caches' in window) for (const k of await caches.keys()) await caches.delete(k);
      return true;
    },
    info: async () => ({
      versao: (import.meta.env.VITE_VERSAO as string | undefined) ?? 'web',
      plataforma: 'web',
      pastaDados: 'navegador',
    }),
    testarNotificacao: async () => {
      if (typeof Notification === 'undefined') throw new Error('Este navegador não suporta notificações.');
      if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') {
        throw new Error('Permissão de notificação negada no navegador.');
      }
      notificarNavegador('Radar Invest', 'As notificações estão funcionando.');
    },
  };
}
