import { describe, expect, it } from 'vitest';
import { ajustePosicaoSchema, operacaoCarteiraSchema, resumirCarteira, type Cotacao, type Posicao } from '../src/index.js';

const pos = (
  ticker: string,
  tipo: Posicao['tipo'],
  quantidade: number,
  precoMedio: number,
  dividendYield: number | null = null,
): Posicao => ({
  id: ticker,
  ticker,
  tipo,
  quantidade,
  precoMedio,
  dividendYield,
  atualizadoEm: '',
});
const cot = (ticker: string, preco: number, variacaoDia: number): Cotacao => ({
  ticker,
  nome: ticker,
  preco,
  variacaoDia,
  abertura: null,
  maxima: null,
  minima: null,
  volume: null,
  moeda: 'BRL',
  atualizadoEm: '',
  fonte: 't',
});

describe('resumirCarteira', () => {
  it('soma investido, valor atual, resultado e alocação', () => {
    const r = resumirCarteira(
      [pos('PETR4', 'acao', 100, 30), pos('MXRF11', 'fii', 1000, 10, 0.12)],
      [cot('PETR4', 36, 0), cot('MXRF11', 9, 0)],
    );
    expect(r.investido).toBe(13000);
    expect(r.valorAtual).toBe(12600);
    expect(r.resultado).toBe(-400);
    expect(r.linhas[0]!.ticker).toBe('MXRF11'); // maior valor primeiro
    expect(r.linhas.find((l) => l.ticker === 'PETR4')!.resultadoPct).toBeCloseTo(20);
    expect(r.alocacao.find((a) => a.tipo === 'fii')!.peso).toBeCloseTo((9000 / 12600) * 100);
    expect(r.rendaMensalEstimada).toBeCloseTo((9000 * 0.12) / 12);
    expect(r.maiorConcentracao).toMatchObject({ ticker: 'MXRF11' });
  });

  it('calcula a variação do dia em reais a partir do percentual', () => {
    const r = resumirCarteira([pos('VALE3', 'acao', 10, 50)], [cot('VALE3', 55, 10)]);
    // ontem: 550 / 1,1 = 500 → ganhou 50 hoje
    expect(r.variacaoDiaValor).toBeCloseTo(50);
    expect(r.variacaoDiaPct).toBeCloseTo(10);
  });

  it('sem cotação usa o preço médio e não inventa resultado', () => {
    const r = resumirCarteira([pos('XXXX3', 'acao', 10, 20)], []);
    expect(r.valorAtual).toBe(200);
    expect(r.resultado).toBe(0);
    expect(r.linhas[0]!.precoAtual).toBeNull();
  });

  it('carteira vazia não divide por zero', () => {
    const r = resumirCarteira([], []);
    expect(r).toMatchObject({ investido: 0, valorAtual: 0, resultadoPct: 0, variacaoDiaPct: 0, maiorConcentracao: null });
  });
});

describe('validações da carteira', () => {
  it('recusa quantidade e preço inválidos', () => {
    expect(operacaoCarteiraSchema.safeParse({ ticker: 'PETR4', quantidade: 0, preco: 10 }).success).toBe(false);
    expect(operacaoCarteiraSchema.safeParse({ ticker: 'PETR4', quantidade: 10, preco: -1 }).success).toBe(false);
    expect(operacaoCarteiraSchema.parse({ ticker: 'petr4', quantidade: 10, preco: 30 }).ticker).toBe('PETR4');
    expect(ajustePosicaoSchema.safeParse({}).success).toBe(false);
  });
});
