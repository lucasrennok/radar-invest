import type { CondicaoAlerta, Preferencias, TipoAtivo } from './schemas.js';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  papel: 'admin' | 'usuario';
  criadoEm: string;
  preferencias: Preferencias;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
  expiraEm: number;
}

export interface Cotacao {
  ticker: string;
  nome: string;
  preco: number;
  variacaoDia: number; // em %
  abertura?: number | null;
  maxima?: number | null;
  minima?: number | null;
  volume?: number | null;
  moeda: string;
  atualizadoEm: string;
  fonte: string;
}

export interface PontoHistorico {
  data: string; // ISO
  fechamento: number;
}

export interface Fundamentos {
  ticker: string;
  lpa: number | null;
  vpa: number | null;
  dividendos12m: number | null;
  roe: number | null;
  setor: string | null;
}

export interface IndicadorEconomico {
  codigo: 'selic' | 'cdi' | 'ipca' | 'dolar';
  nome: string;
  valor: number; // anual em % para taxas; reais para dólar
  data: string;
}

export interface Noticia {
  titulo: string;
  link: string;
  fonte: string;
  publicadaEm: string | null;
  sentimento: 'positivo' | 'negativo' | 'neutro';
  tickers: string[];
}

export interface Favorito {
  id: string;
  ticker: string;
  tipo: TipoAtivo;
  nota: string | null;
  criadoEm: string;
}

export interface Posicao {
  id: string;
  ticker: string;
  tipo: TipoAtivo;
  quantidade: number;
  precoMedio: number;
  dividendYield: number | null;
  atualizadoEm: string;
}

export interface Alerta {
  id: string;
  ticker: string;
  condicao: CondicaoAlerta;
  valor: number;
  repetir: boolean;
  ativo: boolean;
  ultimoDisparoEm: string | null;
  criadoEm: string;
}

export interface Notificacao {
  id: string;
  titulo: string;
  corpo: string;
  ticker: string | null;
  lida: boolean;
  criadaEm: string;
}

export interface Paginado<T> {
  itens: T[];
  total: number;
}
