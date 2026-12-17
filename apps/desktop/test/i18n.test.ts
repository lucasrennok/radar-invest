// Garante que todo texto marcado com t('...') na interface tem tradução em inglês.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { traduzir } from '../src/i18n';
import { en } from '../src/i18n/en';

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = path.join(pasta, nome);
    return statSync(caminho).isDirectory() ? arquivos(caminho) : /\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

const src = path.join(__dirname, '..', 'src');
const chaves = new Set<string>();
for (const arq of arquivos(src).filter((a) => !a.includes(`${path.sep}i18n${path.sep}`))) {
  const codigo = readFileSync(arq, 'utf8');
  for (const m of codigo.matchAll(/\bt\(\s*(['"])((?:\\.|(?!\1).)*)\1/g)) chaves.add(m[2]!.replace(/\\(['"])/g, '$1'));
}

/** Textos que vêm de constantes e são traduzidos na hora de mostrar (t(variavel)). */
const constantes = [
  'Carteira completa',
  'Resultado por ativo, alocação e renda mensal estimada.',
  'Alertas de preço',
  'Aviso de quedas e altas no computador e no celular.',
  'Análise do ativo',
  'Indicadores técnicos, fundamentos e notícias.',
  'Seus dados protegidos',
  'Senha com Argon2, notas cifradas e exclusão quando quiser.',
  'Pregão aberto · fecha às 18h',
  'Pregão fechado · abre às 10h em dia útil',
  'Alertas de preço',
  'Notícias e tendências',
  'Administração',
  'Painel',
  'Carteira',
  'Favoritos',
  'Alertas',
  'Calculadoras',
  'Notícias',
  'Notificações',
  'Configurações',
  'Renda fixa',
  'Comparar títulos',
  'Juros compostos',
  'Ações e FIIs',
  'Preço médio',
  'Preço teto',
  'Preço sobe acima de (R$)',
  'Preço cai abaixo de (R$)',
  'Alta no dia maior que (%)',
  'Queda no dia maior que (%)',
  '1M',
  '3M',
  '6M',
  '1A',
  '2A',
  '5A',
  'Ações',
  'FIIs',
  'Ação',
  'FII',
  '% do CDI',
  'Taxa ao ano (%)',
  'IPCA + (% a.a.)',
  'alta',
  'baixa',
  'lateral',
  'positivo',
  'negativo',
  'neutro',
  'Escuro',
  'Claro',
  'Sistema',
  'Radar',
  'Terminal',
  'Aurora',
  'Areia',
  'Oceano',
  'Azul, o visual padrão',
  'Estilo terminal financeiro, fonte monoespaçada',
  'Roxo e rosa, cantos arredondados',
  'Tons quentes, leitura confortável',
  'Azul-petróleo e ciano',
];

describe('tradução', () => {
  it('todo texto da interface tem versão em inglês', () => {
    expect(chaves.size).toBeGreaterThan(200);
    const faltando = [...chaves, ...constantes].filter((c) => !(c in en));
    expect(faltando).toEqual([]);
  });

  it('as variáveis existem nas duas versões', () => {
    const problemas = Object.entries(en).filter(([pt, ing]) => {
      const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
      return vars(pt) !== vars(ing);
    });
    expect(problemas).toEqual([]);
  });

  it('troca o texto e preenche as variáveis', () => {
    expect(traduzir('en', 'Vender {ticker}', { ticker: 'PETR4' })).toBe('Sell PETR4');
    expect(traduzir('pt', 'Vender {ticker}', { ticker: 'PETR4' })).toBe('Vender PETR4');
    expect(traduzir('en', 'texto sem tradução')).toBe('texto sem tradução');
  });
});
