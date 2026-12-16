import { ApiError, RadarApi, type Tokens, type Usuario } from '@radar/shared';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { registrarPush } from './push';

// Tokens e servidor ficam no SecureStore (Keychain no iOS, Keystore no Android).
const CHAVE_TOKENS = 'radar.tokens';
const CHAVE_SERVIDOR = 'radar.servidor';
const servidorPadrao = (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? 'http://10.0.2.2:3333';

interface Estado {
  api: RadarApi;
  usuario: Usuario | null;
  servidor: string;
  carregando: boolean;
  entrar(email: string, senha: string): Promise<void>;
  sair(): Promise<void>;
  recarregarUsuario(): Promise<void>;
  trocarServidor(url: string): Promise<void>;
  apagarDadosLocais(): Promise<void>;
}

const Contexto = createContext<Estado | null>(null);

export function validarServidor(url: string): string {
  const u = new URL(url.trim());
  const local = ['localhost', '127.0.0.1', '10.0.2.2'].includes(u.hostname) || u.hostname.startsWith('192.168.');
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) throw new Error('Use https:// (http só na rede local).');
  return u.origin;
}

export function ProvedorEstado({ children }: { children: ReactNode }) {
  const [servidor, setServidor] = useState<string | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    void SecureStore.getItemAsync(CHAVE_SERVIDOR).then((s) => setServidor(s ?? servidorPadrao));
  }, []);

  const api = useMemo(
    () =>
      new RadarApi({
        baseUrl: servidor ?? servidorPadrao,
        lerTokens: async () => {
          const bruto = await SecureStore.getItemAsync(CHAVE_TOKENS);
          return bruto ? (JSON.parse(bruto) as Tokens) : null;
        },
        salvarTokens: async (t) => {
          if (t) await SecureStore.setItemAsync(CHAVE_TOKENS, JSON.stringify(t));
          else await SecureStore.deleteItemAsync(CHAVE_TOKENS);
        },
        aoExpirarSessao: () => setUsuario(null),
      }),
    [servidor],
  );

  const recarregarUsuario = useCallback(async () => {
    try {
      setUsuario(await api.eu());
    } catch (erro) {
      if (erro instanceof ApiError && erro.status === 401) setUsuario(null);
    }
  }, [api]);

  useEffect(() => {
    if (!servidor) return;
    void (async () => {
      if (await SecureStore.getItemAsync(CHAVE_TOKENS)) {
        await recarregarUsuario();
        void registrarPush(api);
      }
      setCarregando(false);
    })();
  }, [servidor, api, recarregarUsuario]);

  if (!servidor) return null;
  const valor: Estado = {
    api,
    usuario,
    servidor,
    carregando,
    recarregarUsuario,
    entrar: async (email, senha) => {
      await api.entrar({ email, senha, dispositivo: 'Celular' });
      setUsuario(await api.eu());
      void registrarPush(api);
    },
    sair: async () => {
      await api.sair();
      setUsuario(null);
    },
    trocarServidor: async (url) => {
      const limpo = validarServidor(url);
      await api.sair().catch(() => undefined);
      setUsuario(null);
      await SecureStore.setItemAsync(CHAVE_SERVIDOR, limpo);
      setServidor(limpo);
    },
    apagarDadosLocais: async () => {
      await api.sair().catch(() => undefined); // invalida o login no servidor também
      await SecureStore.deleteItemAsync(CHAVE_TOKENS);
      await SecureStore.deleteItemAsync(CHAVE_SERVIDOR);
      setUsuario(null);
      setServidor(servidorPadrao);
    },
  };
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useEstado(): Estado {
  const v = useContext(Contexto);
  if (!v) throw new Error('useEstado fora do provedor');
  return v;
}

/** Carrega dados com recarregar (para o "puxar para atualizar"). */
export function useDados<T>(buscar: () => Promise<T>, deps: unknown[]) {
  const [dados, setDados] = useState<T | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const recarregar = useCallback(async () => {
    try {
      setDados(await buscar());
      setErro(null);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setCarregando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    void recarregar();
  }, [recarregar]);
  return { dados, erro, carregando, recarregar };
}
