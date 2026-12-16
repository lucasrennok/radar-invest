import { ArrowLeft, BellPlus, CircleCheck, Star, TriangleAlert } from 'lucide-react';
import {
  formatarCompacto,
  formatarNumero,
  formatarPercentual,
  formatarReais,
  precoTetoBazin,
  valorJustoGraham,
  type Favorito,
  formatarData,
} from '@radar/shared';
import { useState } from 'react';
import { GraficoPreco } from '../componentes/Grafico';
import { Aviso, Cartao, Estado, Variacao } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { useCarregar } from '../lib/hooks';
import { ir } from '../lib/rota';
import { useT } from '../i18n';

const PERIODOS = [
  ['1mo', '1M'],
  ['3mo', '3M'],
  ['6mo', '6M'],
  ['1y', '1A'],
  ['2y', '2A'],
  ['5y', '5A'],
] as const;

interface Tecnico {
  retornoPeriodo: number;
  volatilidadeAnual: number;
  drawdownMaximo: number;
  mm20: number | null;
  mm50: number | null;
  mm200: number | null;
  rsi14: number | null;
  sharpe: number | null;
  tendencia: string;
}
interface Indicadores {
  pl: number | null;
  pvp: number | null;
  dividendYield: number | null;
  roe: number | null;
  pontosDeAtencao: string[];
  pontosPositivos: string[];
}

export function Ativo({ ticker }: { ticker: string }) {
  const t = useT();
  const { api } = useApp();
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number][0]>('1y');
  const analise = useCarregar(() => api.analise(ticker), [api, ticker], 60_000);
  const historico = useCarregar(() => api.historico(ticker, periodo), [api, ticker, periodo]);
  const noticias = useCarregar(() => api.noticias(ticker), [api, ticker]);
  const favoritos = useCarregar(() => api.favoritos(), [api]);
  const favorito = favoritos.dados?.find((f: Favorito) => f.ticker === ticker);

  async function alternarFavorito() {
    if (favorito) await api.removerFavorito(favorito.id);
    else await api.adicionarFavorito({ ticker, tipo: /11$/.test(ticker) ? 'fii' : 'acao' });
    await favoritos.recarregar(true);
  }

  const a = analise.dados;
  const tec = a?.tecnico as Tecnico | undefined;
  const ind = a?.indicadores as Indicadores | undefined;
  const f = a?.fundamentos;
  const teto = f?.dividendos12m ? precoTetoBazin(f.dividendos12m) : null;
  const graham = f?.lpa && f?.vpa ? valorJustoGraham(f.lpa, f.vpa) : null;

  return (
    <div className="pagina">
      <button className="link voltar" onClick={() => history.back()}>
        <ArrowLeft size={16} /> {t('Voltar')}
      </button>
      <Estado carregando={analise.carregando} erro={analise.erro}>
        {a && (
          <>
            <div className="topo">
              <div>
                <h1>
                  {ticker} <span className="secundario">{a.cotacao.nome}</span>
                </h1>
                <div className="preco-grande">
                  {formatarReais(a.cotacao.preco)} <Variacao valor={a.cotacao.variacaoDia} />
                </div>
              </div>
              <div className="acoes">
                <button className="com-icone" onClick={alternarFavorito}>
                  <Star size={16} fill={favorito ? 'var(--atencao)' : 'none'} color={favorito ? 'var(--atencao)' : 'currentColor'} />
                  {favorito ? t('Favorito') : t('Favoritar')}
                </button>
                <button className="primario com-icone" onClick={() => ir(`/alertas?ticker=${ticker}`)}>
                  <BellPlus size={16} /> {t('Criar alerta')}
                </button>
              </div>
            </div>

            <Cartao
              titulo={t('Histórico')}
              acoes={PERIODOS.map(([p, rotulo]) => (
                <button key={p} className={p === periodo ? 'ativo' : ''} onClick={() => setPeriodo(p)}>
                  {t(rotulo)}
                </button>
              ))}
            >
              <Estado carregando={historico.carregando} erro={historico.erro} vazio={historico.dados?.length === 0 && t('Sem histórico.')}>
                <GraficoPreco pontos={historico.dados ?? []} />
                <p className="legenda">
                  <span className="cor-destaque">{t('— MM20')}</span> <span className="secundario">{t('- - MM50')}</span>
                </p>
              </Estado>
            </Cartao>

            <div className="grade-2">
              <Cartao titulo={t('Técnico (1 ano)')}>
                {tec && (
                  <dl className="metricas">
                    <dt>{t('Tendência')}</dt>
                    <dd className={tec.tendencia === 'alta' ? 'alta' : tec.tendencia === 'baixa' ? 'baixa' : ''}>{t(tec.tendencia)}</dd>
                    <dt>{t('Retorno no período')}</dt>
                    <dd>
                      <Variacao valor={tec.retornoPeriodo * 100} />
                    </dd>
                    <dt>{t('Volatilidade anual')}</dt>
                    <dd>{formatarPercentual(tec.volatilidadeAnual).replace('+', '')}</dd>
                    <dt>{t('Maior queda (drawdown)')}</dt>
                    <dd className="baixa">{formatarPercentual(-Math.abs(tec.drawdownMaximo))}</dd>
                    <dt>{t('IFR (RSI 14)')}</dt>
                    <dd>
                      {formatarNumero(tec.rsi14)}{' '}
                      {tec.rsi14 != null && (tec.rsi14 > 70 ? t('(sobrecomprado)') : tec.rsi14 < 30 ? t('(sobrevendido)') : '')}
                    </dd>
                    <dt>{t('Médias 20 / 50 / 200')}</dt>
                    <dd>{[tec.mm20, tec.mm50, tec.mm200].map((m) => formatarNumero(m)).join(' / ')}</dd>
                    <dt>{t('Sharpe (vs CDI)')}</dt>
                    <dd>{formatarNumero(tec.sharpe)}</dd>
                  </dl>
                )}
              </Cartao>
              <Cartao titulo={t('Fundamentos')}>
                {ind && (
                  <>
                    <dl className="metricas">
                      <dt>{t('P/L')}</dt>
                      <dd>{formatarNumero(ind.pl)}</dd>
                      <dt>{t('P/VP')}</dt>
                      <dd>{formatarNumero(ind.pvp)}</dd>
                      <dt>{t('Dividend yield (12m)')}</dt>
                      <dd>{formatarPercentual(ind.dividendYield).replace('+', '')}</dd>
                      <dt>{t('ROE')}</dt>
                      <dd>{formatarPercentual(ind.roe).replace('+', '')}</dd>
                      <dt>{t('Preço teto (Bazin, 6%)')}</dt>
                      <dd>{formatarReais(teto)}</dd>
                      <dt>{t('Valor justo (Graham)')}</dt>
                      <dd>{formatarReais(graham)}</dd>
                      <dt>{t('Volume do dia')}</dt>
                      <dd>{formatarCompacto(a.cotacao.volume)}</dd>
                    </dl>
                    {ind.pontosPositivos.map((p) => (
                      <p key={p} className="alta com-icone">
                        <CircleCheck size={16} /> {p}
                      </p>
                    ))}
                    {ind.pontosDeAtencao.map((p) => (
                      <p key={p} className="atencao com-icone">
                        <TriangleAlert size={16} /> {p}
                      </p>
                    ))}
                  </>
                )}
              </Cartao>
            </div>

            <Cartao titulo={t('Notícias')}>
              <Estado
                carregando={noticias.carregando}
                erro={noticias.erro}
                vazio={noticias.dados?.noticias.length === 0 && t('Nenhuma notícia recente.')}
              >
                <ul className="noticias">
                  {noticias.dados?.noticias.slice(0, 10).map((n) => (
                    <li key={n.link}>
                      <span className={`sentimento ${n.sentimento}`} title={t(n.sentimento)} />
                      <a href={n.link} target="_blank" rel="noreferrer noopener">
                        {n.titulo}
                      </a>
                      <span className="secundario">
                        {' '}
                        · {n.fonte}
                        {n.publicadaEm && ` · ${formatarData(n.publicadaEm)}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </Estado>
            </Cartao>
            <Aviso />
          </>
        )}
      </Estado>
    </div>
  );
}
