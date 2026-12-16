// Tradução da interface. O texto em português é a própria chave; o dicionário en.ts traz a versão em inglês.
// Texto sem tradução aparece em português (nunca quebra a tela).
import { useCallback } from 'react';
import { useApp } from '../lib/contexto';
import { en } from './en';

export type Idioma = 'pt' | 'en';
type Variaveis = Record<string, string | number>;

export function traduzir(idioma: Idioma, texto: string, vars?: Variaveis): string {
  let s = idioma === 'en' ? (en[texto] ?? texto) : texto;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export type Traduzir = (texto: string, vars?: Variaveis) => string;

export function useT(): Traduzir {
  const { config } = useApp();
  const idioma = config.idioma;
  return useCallback((texto: string, vars?: Variaveis) => traduzir(idioma, texto, vars), [idioma]);
}
