import { ApiError, definirIdiomaFormatacao, RadarApi, type Tokens, type Usuario } from '@radar/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { aplicarAparencia } from './aparencia';
import { ponte, type ConfigLocal } from './ponte';

interface Estado {
  api: RadarApi;
  usuario: Usuario | null;
  config: ConfigLocal;
  carregando: boolean;
  entrar(email: string, senha: string): Promise<void>;
  sair(): Promise<void>;
  recarregarUsuario(): Promise<void>;
  salvarConfig(p: Partial<ConfigLocal>): Promise<void>;
}

const Contexto = createContext<Estado | null>(null);

export function ProvedorApp({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ConfigLocal | null>(null);
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    void ponte.config.ler().then(setConfig);
  }, []);

  // Aparência e idioma acompanham a config local
  const tema = config?.tema;
  const modo = config?.modo;
  useEffect(() => (tema && modo ? aplicarAparencia(tema, modo) : undefined), [tema, modo]);
  if (config) {
    definirIdiomaFormatacao(config.idioma);
    document.documentElement.lang = config.idioma === 'en' ? 'en' : 'pt-BR';
  }

  const api = useMemo(
    () =>
      new RadarApi({
        baseUrl: config?.servidor ?? 'http://127.0.0.1:3333',
        lerTokens: async () => {
          const bruto = await ponte.sessao.ler();
          return bruto ? (JSON.parse(bruto) as Tokens) : null;
        },
        salvarTokens: (t) => ponte.sessao.salvar(t ? JSON.stringify(t) : null),
        aoExpirarSessao: () => setUsuario(null),
      }),
    [config?.servidor],
  );

  const recarregarUsuario = useCallback(async () => {
    try {
      setUsuario(await api.eu());
    } catch (erro) {
      if (erro instanceof ApiError && erro.status === 401) setUsuario(null);
    }
  }, [api]);

  useEffect(() => {
    if (!config) return;
    void (async () => {
      if (await ponte.sessao.ler()) await recarregarUsuario();
      setCarregando(false);
    })();
  }, [config, recarregarUsuario]);

  const valor: Estado | null = config
    ? {
        api,
        usuario,
        config,
        carregando,
        recarregarUsuario,
        entrar: async (email, senha) => {
          await api.entrar({ email, senha, dispositivo: 'Desktop (Windows)' });
          setUsuario(await api.eu());
          await api.registrarDispositivo({ plataforma: 'desktop', nome: 'Desktop' }).catch(() => undefined);
        },
        sair: async () => {
          await ponte.tempoReal.desconectar();
          await api.sair();
          setUsuario(null);
        },
        salvarConfig: async (p) => setConfig(await ponte.config.salvar(p)),
      }
    : null;

  if (!valor) return null;
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useApp(): Estado {
  const v = useContext(Contexto);
  if (!v) throw new Error('useApp fora do ProvedorApp');
  return v;
}
