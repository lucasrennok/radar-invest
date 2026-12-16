import { formatarData, formatarNumero, formatarPercentual, formatarReais, type Cotacao } from '@radar/shared';
import {
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  BriefcaseBusiness,
  Coins,
  DollarSign,
  Landmark,
  Percent,
  ShoppingCart,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { GraficoPreco } from '../componentes/Grafico';
import { Aviso, Cartao, Estado, Variacao } from '../componentes/ui';
import { useT } from '../i18n';
import { useApp } from '../lib/contexto';
import { useCarregar } from '../lib/hooks';
import { ir } from '../lib/rota';

const ICONE_INDICADOR: Record<string, LucideIcon> = { selic: Landmark, cdi: Percent, ipca: ShoppingCart, dolar: DollarSign };
const COR_TIPO: Record<string, string> = {
  acao: 'var(--destaque)',
  fii: 'var(--alta)',
  etf: 'var(--atencao)',
  bdr: 'var(--baixa)',
  indice: 'var(--texto-2)',
};
const NOME_TIPO: Record<string, string> = { acao: 'Ações', fii: 'FIIs', etf: 'ETFs', bdr: 'BDRs', indice: 'Índices' };

function Kpi({
  classe,
  icone: Icone,
  valor,
  rotulo,
  detalhe,
  rota,
}: {
  classe: string;
  icone: LucideIcon;
  valor: string;
  rotulo: string;
  detalhe?: string;
  rota: string;
}) {
  return (
    <a className={`kpi ${classe}`} href={`#${rota}`}>
      <span className="icone-kpi">
        <Icone size={19} strokeWidth={2.2} />
      </span>
      <strong>{valor}</strong>
      <span>{rotulo}</span>
      {detalhe && <small>{detalhe}</small>}
    </a>
  );
}

function Ranking({ itens }: { itens: Cotacao[] }) {
  const t = useT();
  const maior = Math.max(1, ...itens.map((c) => Math.abs(c.variacaoDia)));
  return (
    <table className="ranking">
      <thead>
        <tr>
          <th>#</th>
          <th>{t('Ativo')}</th>
          <th className="num">{t('Preço')}</th>
          <th>{t('Variação do dia')}</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {itens.map((c, i) => {
          const cor = c.variacaoDia >= 0 ? 'var(--alta)' : 'var(--baixa)';
          return (
            <tr key={c.ticker} onClick={() => ir(`/ativo/${c.ticker}`)}>
              <td className="secundario">{String(i + 1).padStart(2, '0')}</td>
              <td>
                <strong>{c.ticker}</strong>
                <div className="secundario">{c.nome}</div>
              </td>
              <td className="num">{formatarReais(c.preco)}</td>
              <td style={{ width: '32%' }}>
                <div className="barra-prog">
                  <span style={{ width: `${(Math.abs(c.variacaoDia) / maior) * 100}%`, background: cor }} />
                </div>
              </td>
              <td className="num">
                <span className="selo" style={{ color: cor }}>
                  {formatarPercentual(c.variacaoDia, 2, true)}
                </span>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function Painel() {
  const t = useT();
  const { api } = useApp();
  const geral = useCarregar(() => api.visaoGeral(), [api], 60_000);
  const carteira = useCarregar(() => api.carteira(), [api], 60_000);
  const alertas = useCarregar(() => api.alertas(), [api]);
  const ibov = useCarregar(() => api.historico('^BVSP', '6mo'), [api]);
  const favoritos = useCarregar(
    async () => {
      const favs = await api.favoritos();
      return favs.length ? api.cotacoes(favs.map((f) => f.ticker).slice(0, 50)) : [];
    },
    [api],
    60_000,
  );

  const r = carteira.dados?.resumo;
  const ativos = alertas.dados?.filter((a) => a.ativo).length ?? 0;
  const hoje = new Date().toDateString();
  const disparadosHoje = alertas.dados?.filter((a) => a.ultimoDisparoEm && new Date(a.ultimoDisparoEm).toDateString() === hoje).length ?? 0;
  const ibovCotacao = geral.dados?.indices.find((i) => i.ticker === '^BVSP');
  const destaques = [...(geral.dados?.altas ?? []), ...(geral.dados?.baixas ?? [])];

  return (
    <div className="pagina">
      <div className="painel">
        <Cartao
          className="span-8"
          titulo={t('Resumo de hoje')}
          acoes={
            <button className="com-icone" onClick={() => ir('/carteira')}>
              <BriefcaseBusiness size={16} /> {t('Ver carteira')}
            </button>
          }
        >
          <p className="subtitulo-cartao">{t('Sua carteira e seus alertas')}</p>
          <div className="kpis">
            <Kpi
              classe="c1"
              icone={BriefcaseBusiness}
              valor={formatarReais(r?.valorAtual ?? 0)}
              rotulo={t('Patrimônio')}
              detalhe={r ? t('{pct} hoje', { pct: formatarPercentual(r.variacaoDiaPct, 2, true) }) : undefined}
              rota="/carteira"
            />
            <Kpi
              classe="c2"
              icone={TrendingUp}
              valor={formatarReais(r?.resultado ?? 0)}
              rotulo={t('Resultado')}
              detalhe={r ? t('{pct} sobre o investido', { pct: formatarPercentual(r.resultadoPct, 1, true) }) : undefined}
              rota="/carteira"
            />
            <Kpi
              classe="c3"
              icone={Coins}
              valor={formatarReais(r?.rendaMensalEstimada ?? 0)}
              rotulo={t('Renda mensal estimada')}
              detalhe={t('pelo dividend yield informado')}
              rota="/carteira"
            />
            <Kpi
              classe="c4"
              icone={BellRing}
              valor={String(ativos)}
              rotulo={t('Alertas ativos')}
              detalhe={t('{n} disparados hoje', { n: disparadosHoje })}
              rota="/alertas"
            />
          </div>
        </Cartao>

        <Cartao className="span-4" titulo={t('Indicadores')}>
          <Estado carregando={geral.carregando} erro={geral.erro}>
            <div className="indicadores">
              {geral.dados?.indicadores.map((i) => {
                const Icone = ICONE_INDICADOR[i.codigo] ?? Percent;
                return (
                  <div key={i.codigo} className="indicador" title={t(i.nome)}>
                    <span className="icone-ind">
                      <Icone size={18} />
                    </span>
                    <div>
                      <strong>{i.codigo === 'dolar' ? formatarReais(i.valor) : `${formatarNumero(i.valor)}%`}</strong>
                      <small>{t(i.nome)}</small>
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="secundario" style={{ marginBottom: 0 }}>
              {t('Banco Central')} · {formatarData(geral.dados?.indicadores[0]?.data)}
            </p>
          </Estado>
        </Cartao>

        <Cartao
          className="span-7"
          titulo={t('Ibovespa · 6 meses')}
          acoes={
            ibovCotacao && (
              <span className="com-icone">
                <strong>{formatarNumero(ibovCotacao.preco)}</strong> <Variacao valor={ibovCotacao.variacaoDia} />
              </span>
            )
          }
        >
          <Estado carregando={ibov.carregando} erro={ibov.erro} vazio={ibov.dados?.length === 0 && t('Sem histórico.')}>
            <GraficoPreco pontos={ibov.dados ?? []} medias={false} altura={250} />
          </Estado>
        </Cartao>

        <Cartao className="span-5" titulo={t('Alocação')}>
          {r && r.linhas.length > 0 ? (
            <>
              <div style={{ width: '100%', height: 210 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={r.alocacao} dataKey="valor" nameKey="tipo" innerRadius={62} outerRadius={92} paddingAngle={3} stroke="none">
                      {r.alocacao.map((a) => (
                        <Cell key={a.tipo} fill={COR_TIPO[a.tipo] ?? 'var(--destaque)'} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: 'var(--fundo-2)', border: '1px solid var(--linha)', borderRadius: 8 }}
                      formatter={(v, n) => [formatarReais(Number(v)), t(NOME_TIPO[String(n)] ?? String(n))]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="legenda-grafico">
                {r.alocacao.map((a) => (
                  <span key={a.tipo}>
                    <i style={{ background: COR_TIPO[a.tipo] }} /> {t(NOME_TIPO[a.tipo] ?? a.tipo)}{' '}
                    {formatarNumero(Number(a.peso.toFixed(1)))}%
                  </span>
                ))}
              </div>
            </>
          ) : (
            <div className="vazio-cartao">
              <BriefcaseBusiness size={32} />
              <span>{t('Registre suas compras para ver a divisão da carteira.')}</span>
              <button className="primario" onClick={() => ir('/carteira')}>
                {t('Registrar compra')}
              </button>
            </div>
          )}
        </Cartao>

        <Cartao className="span-7" titulo={t('Meus favoritos')} acoes={<button onClick={() => ir('/favoritos')}>{t('Gerenciar')}</button>}>
          <Estado
            carregando={favoritos.carregando}
            erro={favoritos.erro}
            vazio={favoritos.dados?.length === 0 && t('Busque um ativo e toque na estrela para acompanhar aqui.')}
          >
            <Ranking itens={favoritos.dados ?? []} />
          </Estado>
        </Cartao>

        <Cartao className="span-5" titulo={t('Destaques do dia')}>
          <Estado carregando={geral.carregando} vazio={destaques.length === 0 && t('Sem dados agora.')}>
            <ul className="lista-destaques">
              {destaques.map((c) => {
                const sobe = c.variacaoDia >= 0;
                const Seta = sobe ? ArrowUpRight : ArrowDownRight;
                return (
                  <li key={c.ticker} onClick={() => ir(`/ativo/${c.ticker}`)}>
                    <span className={`seta ${sobe ? 'sobe' : 'desce'}`}>
                      <Seta size={17} />
                    </span>
                    <div>
                      <strong>{c.ticker}</strong>
                      <small>{c.nome}</small>
                    </div>
                    <span className="num">{formatarReais(c.preco)}</span>
                    <Variacao valor={c.variacaoDia} />
                  </li>
                );
              })}
            </ul>
          </Estado>
        </Cartao>
      </div>
      <p className="secundario">
        {t('Fonte:')} {geral.dados?.fonte ?? '—'} {t('· cotações podem ter atraso de até 15 minutos.')}
      </p>
      <Aviso />
    </div>
  );
}
