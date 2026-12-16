// Idioma, modo e template: ficam salvos no celular e valem para todo o app.
import { definirIdiomaFormatacao } from '@radar/shared';
import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { ContextoIdioma, type Idioma } from './i18n';
import { ContextoTema, montarTema, type Modo, type NomeTema } from './tema';

const CHAVE = 'radar.aparencia';

export interface Aparencia {
  idioma: Idioma;
  modo: Modo;
  tema: NomeTema;
}

const padrao: Aparencia = { idioma: 'pt', modo: 'sistema', tema: 'radar' };

interface Estado extends Aparencia {
  salvar(p: Partial<Aparencia>): void;
  apagar(): Promise<void>;
}

const Contexto = createContext<Estado | null>(null);
export const useAparencia = () => {
  const v = useContext(Contexto);
  if (!v) throw new Error('useAparencia fora do provedor');
  return v;
};

const valido = (p: Partial<Aparencia>): Partial<Aparencia> => ({
  ...(p.idioma === 'pt' || p.idioma === 'en' ? { idioma: p.idioma } : {}),
  ...(['escuro', 'claro', 'sistema'].includes(p.modo as string) ? { modo: p.modo } : {}),
  ...(['radar', 'terminal', 'aurora', 'areia', 'oceano'].includes(p.tema as string) ? { tema: p.tema } : {}),
});

export function ProvedorAparencia({ children }: { children: ReactNode }) {
  const [ap, setAp] = useState<Aparencia>(padrao);
  const [pronto, setPronto] = useState(false);
  const esquema = useColorScheme();

  useEffect(() => {
    void SecureStore.getItemAsync(CHAVE)
      .then((bruto) => bruto && setAp({ ...padrao, ...valido(JSON.parse(bruto) as Partial<Aparencia>) }))
      .catch(() => undefined)
      .finally(() => setPronto(true));
  }, []);

  const escuro = ap.modo === 'sistema' ? esquema !== 'light' : ap.modo === 'escuro';
  const tema = useMemo(() => montarTema(ap.tema, escuro), [ap.tema, escuro]);
  definirIdiomaFormatacao(ap.idioma);

  const estado: Estado = {
    ...ap,
    salvar: (p) => {
      const novo = { ...ap, ...valido(p) };
      setAp(novo);
      void SecureStore.setItemAsync(CHAVE, JSON.stringify(novo));
    },
    apagar: async () => {
      await SecureStore.deleteItemAsync(CHAVE);
      setAp(padrao);
    },
  };

  if (!pronto) return null;
  return (
    <Contexto.Provider value={estado}>
      <ContextoIdioma.Provider value={ap.idioma}>
        <ContextoTema.Provider value={tema}>{children}</ContextoTema.Provider>
      </ContextoIdioma.Provider>
    </Contexto.Provider>
  );
}
