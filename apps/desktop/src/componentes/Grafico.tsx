import { formatarReais, type PontoHistorico, formatarData, localeAtual } from '@radar/shared';
import { serieMediaMovel } from '@radar/shared';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useT } from '../i18n';

/** Eixo de preço: até 1.000 com 2 casas; acima disso compacto (43 mil / 43K). */
const eixoPreco = (v: number) =>
  Math.abs(v) >= 1000
    ? new Intl.NumberFormat(localeAtual(), { notation: 'compact', maximumFractionDigits: 1 }).format(v)
    : new Intl.NumberFormat(localeAtual(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);

/** Eixo do gráfico: valores inteiros, sem centavos (funciona em pt e en). */
const reaisSemCentavos = (v: number) =>
  new Intl.NumberFormat(localeAtual(), { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(v);

const data = (iso: string) => new Date(iso).toLocaleDateString(localeAtual(), { day: '2-digit', month: 'short' });

export function GraficoPreco({ pontos, medias = true, altura = 320 }: { pontos: PontoHistorico[]; medias?: boolean; altura?: number }) {
  const t = useT();
  const precos = pontos.map((p) => p.fechamento);
  const mm20 = serieMediaMovel(precos, 20);
  const mm50 = serieMediaMovel(precos, 50);
  const dados = pontos.map((p, i) => ({ data: p.data, preco: p.fechamento, mm20: mm20[i], mm50: mm50[i] }));
  const subiu = precos.length > 1 && precos.at(-1)! >= precos[0]!;
  const cor = subiu ? 'var(--alta)' : 'var(--baixa)';
  return (
    <div style={{ width: '100%', height: altura }}>
      <ResponsiveContainer>
        <ComposedChart data={dados} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="preenchimento" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={cor} stopOpacity={0.25} />
              <stop offset="100%" stopColor={cor} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--linha)" vertical={false} />
          <XAxis dataKey="data" tickFormatter={data} minTickGap={40} stroke="var(--texto-2)" fontSize={12} />
          <YAxis domain={['auto', 'auto']} width={64} stroke="var(--texto-2)" fontSize={12} tickFormatter={eixoPreco} />
          <Tooltip
            contentStyle={{ background: 'var(--fundo-2)', border: '1px solid var(--linha)', borderRadius: 8 }}
            labelFormatter={(l) => formatarData(String(l))}
            formatter={(v, nome) => [formatarReais(Number(v)), nome === 'preco' ? t('Preço') : String(nome).toUpperCase()]}
          />
          <Area type="monotone" dataKey="preco" stroke={cor} fill="url(#preenchimento)" strokeWidth={2} dot={false} />
          {medias && <Line type="monotone" dataKey="mm20" stroke="var(--destaque)" dot={false} strokeWidth={1} connectNulls />}
          {medias && (
            <Line type="monotone" dataKey="mm50" stroke="var(--texto-2)" dot={false} strokeWidth={1} strokeDasharray="4 3" connectNulls />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GraficoEvolucao({
  dados,
  chaves,
}: {
  dados: Record<string, number>[];
  chaves: { chave: string; nome: string; cor: string }[];
}) {
  const t = useT();
  return (
    <div style={{ width: '100%', height: 260 }}>
      <ResponsiveContainer>
        <ComposedChart data={dados} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--linha)" vertical={false} />
          <XAxis
            dataKey="mes"
            stroke="var(--texto-2)"
            fontSize={12}
            tickFormatter={(m: number) => (m % 12 === 0 ? t('{n}a', { n: m / 12 }) : t('{n}m', { n: m }))}
          />
          <YAxis width={80} stroke="var(--texto-2)" fontSize={12} tickFormatter={(v: number) => reaisSemCentavos(v)} />
          <Tooltip
            contentStyle={{ background: 'var(--fundo-2)', border: '1px solid var(--linha)', borderRadius: 8 }}
            formatter={(v) => formatarReais(Number(v))}
            labelFormatter={(m) => t('Mês {m}', { m: String(m) })}
          />
          {chaves.map((c) => (
            <Area
              key={c.chave}
              type="monotone"
              dataKey={c.chave}
              name={c.nome}
              stroke={c.cor}
              fill={c.cor}
              fillOpacity={0.12}
              strokeWidth={2}
              dot={false}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
