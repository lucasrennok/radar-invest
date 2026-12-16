import { describe, expect, it } from 'vitest';
import {
  aliquotaIOF,
  aliquotaIR,
  compararRendaFixa,
  jurosCompostos,
  numeroMagico,
  precoMedio,
  precoTetoBazin,
  projetarRendaVariavel,
  simularRendaFixa,
  taxaAnualDoTitulo,
  taxaEquivalenteIsenta,
  valorJustoGraham,
  anualParaMensal,
  mensalParaAnual,
  taxaReal,
} from '../src/index.js';

describe('impostos', () => {
  it('IR segue a tabela regressiva', () => {
    expect([aliquotaIR(1), aliquotaIR(180), aliquotaIR(181), aliquotaIR(360), aliquotaIR(361), aliquotaIR(720), aliquotaIR(721)]).toEqual([
      0.225, 0.225, 0.2, 0.2, 0.175, 0.175, 0.15,
    ]);
  });
  it('IOF zera a partir de 30 dias', () => {
    expect(aliquotaIOF(1)).toBe(0.96);
    expect(aliquotaIOF(15)).toBe(0.5);
    expect(aliquotaIOF(29)).toBe(0.03);
    expect(aliquotaIOF(30)).toBe(0);
    expect(aliquotaIOF(400)).toBe(0);
  });
});

describe('taxas', () => {
  it('conversões são inversas', () => {
    expect(mensalParaAnual(anualParaMensal(0.15))).toBeCloseTo(0.15, 10);
    expect(taxaReal(0.1, 0.04)).toBeCloseTo(0.0576923, 6);
  });
});

describe('renda fixa', () => {
  const base = { valorInicial: 10000, meses: 12, cdiAnual: 0.14, ipcaAnual: 0.045 };

  it('100% do CDI rende o próprio CDI', () => {
    expect(taxaAnualDoTitulo({ ...base, tipo: 'pos_cdi', taxa: 1 })).toBeCloseTo(0.14, 10);
  });

  it('CDB de 1 ano paga 17,5% de IR sobre o rendimento', () => {
    const r = simularRendaFixa({ ...base, tipo: 'pos_cdi', taxa: 1 });
    expect(r.valorBruto).toBeCloseTo(11400, 0);
    expect(r.impostoRenda).toBeCloseTo(1400 * 0.175, 0);
    expect(r.iof).toBe(0);
    expect(r.valorLiquido).toBeCloseTo(11400 - 245, 0);
  });

  it('LCI isenta não paga IR', () => {
    const r = simularRendaFixa({ ...base, tipo: 'pos_cdi', taxa: 0.9, isentoIR: true });
    expect(r.impostoRenda).toBe(0);
    expect(r.valorLiquido).toBe(r.valorBruto);
  });

  it('IPCA+ compõe inflação e juro real', () => {
    expect(taxaAnualDoTitulo({ ...base, tipo: 'ipca', taxa: 0.06 })).toBeCloseTo(1.045 * 1.06 - 1, 10);
  });

  it('poupança rende 0,5% ao mês com Selic acima de 8,5%', () => {
    const r = simularRendaFixa({ ...base, tipo: 'poupanca', taxa: 0, selicAnual: 0.14 });
    expect(r.taxaMensalBruta).toBeCloseTo(0.005, 6);
    expect(r.impostoRenda).toBe(0);
  });

  it('cada aporte paga IR pelo próprio prazo', () => {
    const r = simularRendaFixa({ ...base, valorInicial: 0, aporteMensal: 1000, tipo: 'pre', taxa: 0.12 });
    expect(r.totalInvestido).toBe(11000); // 11 aportes (o do último mês não rende)
    // aportes recentes pagam 22,5% → IR médio maior que 17,5%
    expect(r.impostoRenda / (r.rendimentoBruto - r.iof)).toBeGreaterThan(0.2);
  });

  it('evolução começa no valor inicial e termina no bruto', () => {
    const r = simularRendaFixa({ ...base, tipo: 'pre', taxa: 0.1 });
    expect(r.evolucao[0]).toEqual({ mes: 0, investido: 10000, bruto: 10000 });
    expect(r.evolucao.at(-1)!.bruto).toBeCloseTo(r.valorBruto, 1);
  });

  it('rejeita entradas inválidas', () => {
    expect(() => simularRendaFixa({ ...base, meses: 0, tipo: 'pre', taxa: 0.1 })).toThrow(RangeError);
    expect(() => simularRendaFixa({ ...base, valorInicial: -1, tipo: 'pre', taxa: 0.1 })).toThrow(RangeError);
    expect(() => simularRendaFixa({ ...base, tipo: 'pre', taxa: Number.NaN })).toThrow(RangeError);
  });

  it('compara títulos e ordena pelo líquido', () => {
    const lista = compararRendaFixa(base, [
      { nome: 'CDB 100%', tipo: 'pos_cdi', taxa: 1 },
      { nome: 'LCI 95%', tipo: 'pos_cdi', taxa: 0.95, isentoIR: true },
    ]);
    expect(lista[0]!.nome).toBe('LCI 95%');
  });

  it('taxa equivalente isenta', () => {
    expect(taxaEquivalenteIsenta(1, 400)).toBeCloseTo(0.825, 6);
  });
});

describe('renda variável', () => {
  it('juros compostos sem taxa é só a soma dos aportes', () => {
    const r = jurosCompostos({ valorInicial: 100, aporteMensal: 10, taxaAnual: 0, meses: 10 });
    expect(r.valorFinal).toBe(200);
    expect(r.juros).toBe(0);
    expect(r.evolucao).toHaveLength(11);
  });

  it('juros compostos com taxa', () => {
    const r = jurosCompostos({ valorInicial: 1000, aporteMensal: 0, taxaAnual: 0.1, meses: 24 });
    expect(r.valorFinal).toBeCloseTo(1210, 0);
  });

  it('projeção reinvestindo dividendos acumula mais cotas', () => {
    const base = { preco: 100, quantidade: 100, dividendYield: 0.12, valorizacaoAnual: 0, aporteMensal: 0, meses: 24 };
    const com = projetarRendaVariavel({ ...base, reinvestirDividendos: true });
    const sem = projetarRendaVariavel({ ...base, reinvestirDividendos: false });
    expect(com.quantidadeFinal).toBeGreaterThan(sem.quantidadeFinal);
    expect(sem.quantidadeFinal).toBe(100);
    expect(sem.dividendosRecebidos).toBeCloseTo(2400, 0);
  });

  it('fórmulas de preço justo', () => {
    expect(precoTetoBazin(3)).toBe(50);
    expect(valorJustoGraham(2, 10)).toBeCloseTo(21.21, 2);
    expect(valorJustoGraham(-1, 10)).toBeNull();
    expect(numeroMagico(100, 0.8)).toBe(125);
    expect(numeroMagico(100, 0)).toBeNull();
    expect(precoMedio(10, 20, 10, 30)).toBe(25);
    expect(() => precoTetoBazin(3, 0)).toThrow();
  });
});
