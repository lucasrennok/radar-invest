// Tradução do app. O texto em português é a chave; en traz a versão em inglês. Sem tradução, aparece em português.
import { createContext, useCallback, useContext } from 'react';
import { en } from './i18n-en';

export type Idioma = 'pt' | 'en';
type Variaveis = Record<string, string | number>;

export function traduzir(idioma: Idioma, texto: string, vars?: Variaveis): string {
  let s = idioma === 'en' ? (en[texto] ?? texto) : texto;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

export const ContextoIdioma = createContext<Idioma>('pt');

export function useT() {
  const idioma = useContext(ContextoIdioma);
  return useCallback((texto: string, vars?: Variaveis) => traduzir(idioma, texto, vars), [idioma]);
}
