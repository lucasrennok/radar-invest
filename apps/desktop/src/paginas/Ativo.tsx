import {
  formatarCompacto,
  formatarNumero,
  formatarPercentual,
  formatarReais,
  precoTetoBazin,
  valorJustoGraham,
  type Favorito,
} from '@radar/shared';
import { useState } from 'react';
import { GraficoPreco } from '../componentes/Grafico';
import { Aviso, Cartao, Estado, Variacao } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { useCarregar } from '../lib/hooks';
import { ir } from '../lib/rota';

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
        ← Voltar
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
                <button onClick={alternarFavorito}>{favorito ? '★ Favorito' : '☆ Favoritar'}</button>
                <button className="primario" onClick={() => ir(`/alertas?ticker=${ticker}`)}>
                  🔔 Criar alerta
                </button>
              </div>
            </div>

            <Cartao
              titulo="Histórico"
              acoes={PERIODOS.map(([p, rotulo]) => (
                <button key={p} className={p === periodo ? 'ativo' : ''} onClick={() => setPeriodo(p)}>
                  {rotulo}
                </button>
              ))}
            >
              <Estado carregando={historico.carregando} erro={historico.erro} vazio={historico.dados?.length === 0 && 'Sem histórico.'}>
                <GraficoPreco pontos={historico.dados ?? []} />
                <p className="legenda">
                  <span className="cor-destaque">— MM20</span> <span className="secundario">- - MM50</span>
                </p>
              </Estado>
            </Cartao>

            <div className="grade-2">
              <Cartao titulo="📊 Técnico (1 ano)">
                {tec && (
                  <dl className="metricas">
                    <dt>Tendência</dt>
                    <dd className={tec.tendencia === 'alta' ? 'alta' : tec.tendencia === 'baixa' ? 'baixa' : ''}>{tec.tendencia}</dd>
                    <dt>Retorno no período</dt>
                    <dd>
                      <Variacao valor={tec.retornoPeriodo * 100} />
                    </dd>
                    <dt>Volatilidade anual</dt>
                    <dd>{formatarPercentual(tec.volatilidadeAnual).replace('+', '')}</dd>
                    <dt>Maior queda (drawdown)</dt>
                    <dd className="baixa">{formatarPercentual(-Math.abs(tec.drawdownMaximo))}</dd>
                    <dt>IFR (RSI 14)</dt>
                    <dd>
                      {formatarNumero(tec.rsi14)}{' '}
                      {tec.rsi14 != null && (tec.rsi14 > 70 ? '(sobrecomprado)' : tec.rsi14 < 30 ? '(sobrevendido)' : '')}
                    </dd>
                    <dt>Médias 20 / 50 / 200</dt>
                    <dd>{[tec.mm20, tec.mm50, tec.mm200].map((m) => formatarNumero(m)).join(' / ')}</dd>
                    <dt>Sharpe (vs CDI)</dt>
                    <dd>{formatarNumero(tec.sharpe)}</dd>
                  </dl>
                )}
              </Cartao>
              <Cartao titulo="🏦 Fundamentos">
                {ind && (
                  <>
                    <dl className="metricas">
                      <dt>P/L</dt>
                      <dd>{formatarNumero(ind.pl)}</dd>
                      <dt>P/VP</dt>
                      <dd>{formatarNumero(ind.pvp)}</dd>
                      <dt>Dividend yield (12m)</dt>
                      <dd>{formatarPercentual(ind.dividendYield).replace('+', '')}</dd>
                      <dt>ROE</dt>
                      <dd>{formatarPercentual(ind.roe).replace('+', '')}</dd>
                      <dt>Preço teto (Bazin, 6%)</dt>
                      <dd>{formatarReais(teto)}</dd>
                      <dt>Valor justo (Graham)</dt>
                      <dd>{formatarReais(graham)}</dd>
                      <dt>Volume do dia</dt>
                      <dd>{formatarCompacto(a.cotacao.volume)}</dd>
                    </dl>
                    {ind.pontosPositivos.map((p) => (
                      <p key={p} className="alta">
                        ✓ {p}
                      </p>
                    ))}
                    {ind.pontosDeAtencao.map((p) => (
                      <p key={p} className="atencao">
                        ! {p}
                      </p>
                    ))}
                  </>
                )}
              </Cartao>
            </div>

            <Cartao titulo="📰 Notícias">
              <Estado
                carregando={noticias.carregando}
                erro={noticias.erro}
                vazio={noticias.dados?.noticias.length === 0 && 'Nenhuma notícia recente.'}
              >
                <ul className="noticias">
                  {noticias.dados?.noticias.slice(0, 10).map((n) => (
                    <li key={n.link}>
                      <span className={`sentimento ${n.sentimento}`} title={n.sentimento} />
                      <a href={n.link} target="_blank" rel="noreferrer noopener">
                        {n.titulo}
                      </a>
                      <span className="secundario">
                        {' '}
                        · {n.fonte}
                        {n.publicadaEm && ` · ${new Date(n.publicadaEm).toLocaleDateString('pt-BR')}`}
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
