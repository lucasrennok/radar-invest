import { describe, expect, it } from 'vitest';
import {
  beta,
  calcularIndicadores,
  drawdownMaximo,
  mediaMovel,
  mediaMovelExponencial,
  resumoTecnico,
  retornoAcumulado,
  rsi,
  sentimentoDaManchete,
  serieMediaMovel,
  sharpe,
  termosEmAlta,
  volatilidadeAnual,
  tickerSchema,
  alertaSchema,
  cadastroSchema,
} from '../src/index.js';

const subindo = Array.from({ length: 60 }, (_, i) => 10 + i * 0.5);
const caindo = [...subindo].reverse();

describe('métricas técnicas', () => {
  it('retorno, drawdown e médias', () => {
    expect(retornoAcumulado([10, 15])).toBeCloseTo(0.5);
    expect(drawdownMaximo([10, 20, 10, 15])).toBeCloseTo(-0.5);
    expect(drawdownMaximo(subindo)).toBe(0);
    expect(mediaMovel([1, 2, 3, 4], 2)).toBe(3.5);
    expect(mediaMovel([1], 2)).toBeNull();
    expect(serieMediaMovel([1, 2, 3], 2)).toEqual([null, 1.5, 2.5]);
    expect(mediaMovelExponencial([1, 1, 1, 1], 2)).toBe(1);
  });

  it('RSI no extremo de alta é 100 e cai na queda', () => {
    expect(rsi(subindo)).toBe(100);
    expect(rsi(caindo)!).toBeLessThan(5);
    expect(rsi([1, 2])).toBeNull();
  });

  it('volatilidade de série constante é zero', () => {
    expect(volatilidadeAnual(Array(30).fill(10))).toBe(0);
    expect(volatilidadeAnual([10, 11, 10, 11, 10])).toBeGreaterThan(0.5);
  });

  it('beta de um ativo contra ele mesmo é 1', () => {
    const serie = Array.from({ length: 40 }, (_, i) => 100 + Math.sin(i) * 5 + i);
    expect(beta(serie, serie)).toBeCloseTo(1, 10);
    expect(beta([1, 2], [1, 2])).toBeNull();
  });

  it('sharpe precisa de pelo menos 20 retornos', () => {
    expect(sharpe([1, 2, 3], 0.1)).toBeNull();
    const serie = Array.from({ length: 40 }, (_, i) => 100 * 1.01 ** i * (i % 2 ? 1.002 : 0.998));
    expect(sharpe(serie, 0)!).toBeGreaterThan(0);
  });

  it('resumo indica tendência de alta e de baixa', () => {
    expect(resumoTecnico(subindo).tendencia).toBe('alta');
    expect(resumoTecnico(caindo).tendencia).toBe('baixa');
    expect(resumoTecnico([1, 2]).tendencia).toBe('indefinida');
  });
});

describe('fundamentos', () => {
  it('calcula P/L, P/VP e DY e aponta riscos', () => {
    const r = calcularIndicadores({ preco: 30, lpa: 6, vpa: 20, dividendos12m: 6, roe: 0.3 });
    expect(r.pl).toBe(5);
    expect(r.pvp).toBe(1.5);
    expect(r.dividendYield).toBe(0.2);
    expect(r.pontosDeAtencao.join(' ')).toMatch(/extraordinário/);
    expect(r.pontosPositivos.join(' ')).toMatch(/ROE/);
  });
  it('prejuízo não gera P/L', () => {
    const r = calcularIndicadores({ preco: 10, lpa: -1 });
    expect(r.pl).toBeNull();
    expect(r.pontosDeAtencao[0]).toMatch(/prejuízo/);
  });
  it('FII abaixo do patrimonial', () => {
    expect(calcularIndicadores({ preco: 90, vpa: 100, tipo: 'fii' }).pontosPositivos[0]).toMatch(/abaixo/);
  });
});

describe('sentimento', () => {
  it('classifica manchetes', () => {
    expect(sentimentoDaManchete('Petrobras dispara após lucro recorde').sentimento).toBe('positivo');
    expect(sentimentoDaManchete('Ações da Vale despencam com queda do minério').sentimento).toBe('negativo');
    expect(sentimentoDaManchete('Empresa divulga balanço trimestral').sentimento).toBe('neutro');
  });
  it('acha termos repetidos', () => {
    const t = termosEmAlta(['Petrobras sobe', 'Petrobras anuncia dividendos', 'Dividendos da Petrobras', 'Vale cai']);
    expect(t[0]).toEqual({ termo: 'petrobras', vezes: 3 });
    expect(t.find((x) => x.termo === 'dividendos')?.vezes).toBe(2);
  });
});

describe('validação', () => {
  it('tickers', () => {
    expect(tickerSchema.parse(' petr4 ')).toBe('PETR4');
    expect(tickerSchema.parse('HGLG11')).toBe('HGLG11');
    expect(tickerSchema.parse('^BVSP')).toBe('^BVSP');
    expect(tickerSchema.safeParse('PETR4; DROP TABLE').success).toBe(false);
    expect(tickerSchema.safeParse('../etc').success).toBe(false);
  });
  it('alertas', () => {
    expect(alertaSchema.safeParse({ ticker: 'PETR4', condicao: 'preco_acima', valor: 40 }).success).toBe(true);
    expect(alertaSchema.safeParse({ ticker: 'PETR4', condicao: 'preco_acima', valor: -1 }).success).toBe(false);
    expect(alertaSchema.safeParse({ ticker: 'PETR4', condicao: 'variacao_dia_abaixo', valor: -5 }).success).toBe(true);
    expect(alertaSchema.safeParse({ ticker: 'PETR4', condicao: 'variacao_dia_abaixo', valor: 500 }).success).toBe(false);
  });
  it('senha forte no cadastro', () => {
    expect(cadastroSchema.safeParse({ nome: 'Ana', email: 'a@b.com', senha: 'curta1' }).success).toBe(false);
    expect(cadastroSchema.safeParse({ nome: 'Ana', email: 'a@b.com', senha: 'somenteletras' }).success).toBe(false);
    const ok = cadastroSchema.parse({ nome: 'Ana', email: ' A@B.COM ', senha: 'senhaforte123' });
    expect(ok.email).toBe('a@b.com');
  });
});

import { definirIdiomaFormatacao, formatarPercentual as fp, formatarReais as fr } from '../src/format.js';
describe('formatação por idioma', () => {
  it('escreve em pt e em en', () => {
    definirIdiomaFormatacao('pt');
    expect(fr(1234.5).replace(/\s/g, ' ')).toBe('R$ 1.234,50');
    expect(fp(1.234, 1, true)).toBe('+1,2%');
    definirIdiomaFormatacao('en');
    expect(fr(1234.5)).toBe('R$1,234.50');
    expect(fp(-1.234, 1, true)).toBe('-1.2%');
    definirIdiomaFormatacao('pt');
  });
});
