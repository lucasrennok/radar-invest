/** Classificação simples de sentimento de manchetes em português, por palavras-chave. */

const POSITIVAS = [
  'alta',
  'sobe',
  'subiu',
  'dispara',
  'disparou',
  'recorde',
  'lucro',
  'cresce',
  'cresceu',
  'crescimento',
  'valoriza',
  'valorizou',
  'otimismo',
  'aprovado',
  'aprova',
  'compra',
  'dividendos',
  'supera',
  'superou',
  'avança',
  'avançou',
  'ganho',
  'ganhos',
  'melhora',
  'expansão',
  'positivo',
  'acordo',
  'corte de juros',
];
const NEGATIVAS = [
  'queda',
  'cai',
  'caiu',
  'despenca',
  'despencou',
  'prejuízo',
  'recua',
  'recuou',
  'perde',
  'perdeu',
  'perda',
  'perdas',
  'crise',
  'rebaixa',
  'rebaixamento',
  'investigação',
  'fraude',
  'multa',
  'processo',
  'calote',
  'recuperação judicial',
  'demissões',
  'inflação',
  'pessimismo',
  'negativo',
  'risco',
  'alta de juros',
  'venda',
  'tombo',
  'desaba',
];

function normalizar(texto: string): string {
  return ` ${texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9% ]/g, ' ')} `;
}

const POS = POSITIVAS.map((p) => normalizar(p).trim());
const NEG = NEGATIVAS.map((p) => normalizar(p).trim());

export type Sentimento = 'positivo' | 'negativo' | 'neutro';

export function sentimentoDaManchete(texto: string): { sentimento: Sentimento; pontos: number } {
  const t = normalizar(texto);
  let pontos = 0;
  for (const p of POS) if (t.includes(` ${p} `)) pontos += 1;
  for (const n of NEG) if (t.includes(` ${n} `)) pontos -= 1;
  return { sentimento: pontos > 0 ? 'positivo' : pontos < 0 ? 'negativo' : 'neutro', pontos };
}

/** Termos mais citados numa lista de manchetes (para a aba de tendências). */
export function termosEmAlta(textos: string[], limite = 10): { termo: string; vezes: number }[] {
  const ignorar = new Set(
    'de da do das dos e a o as os em no na nos nas para por com que um uma se ao ou mais sobre apos ate como seu sua ja nao diz sao ser foi tem pode the and of to in'.split(
      ' ',
    ),
  );
  const contagem = new Map<string, number>();
  for (const texto of textos) {
    const vistos = new Set<string>();
    for (const palavra of normalizar(texto).split(/\s+/)) {
      if (palavra.length < 4 || ignorar.has(palavra) || /^\d+$/.test(palavra) || vistos.has(palavra)) continue;
      vistos.add(palavra);
      contagem.set(palavra, (contagem.get(palavra) ?? 0) + 1);
    }
  }
  return [...contagem.entries()]
    .filter(([, n]) => n > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limite)
    .map(([termo, vezes]) => ({ termo, vezes }));
}
