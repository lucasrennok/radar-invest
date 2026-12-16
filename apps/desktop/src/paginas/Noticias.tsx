import { X } from 'lucide-react';
import { formatarData } from '@radar/shared';
import { useState } from 'react';
import { BuscaAtivo } from '../componentes/BuscaAtivo';
import { Cartao, Estado } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { useCarregar } from '../lib/hooks';
import { useT } from '../i18n';

export function Noticias() {
  const t = useT();
  const { api } = useApp();
  const [ticker, setTicker] = useState<string | undefined>();
  const r = useCarregar(() => api.noticias(ticker), [api, ticker], 10 * 60_000);
  const contagem = { positivo: 0, negativo: 0, neutro: 0 };
  for (const n of r.dados?.noticias ?? []) contagem[n.sentimento]++;
  const total = r.dados?.noticias.length || 1;

  return (
    <div className="pagina">
      <div className="topo">
        <h1>
          {t('Notícias e tendências')}{' '}
          {ticker && (
            <span className="etiqueta" onClick={() => setTicker(undefined)}>
              {ticker} <X size={12} />
            </span>
          )}
        </h1>
        <BuscaAtivo aoEscolher={setTicker} placeholder={t('Filtrar por ativo…')} />
      </div>
      <Estado carregando={r.carregando} erro={r.erro}>
        <div className="grade-2">
          <Cartao titulo={t('Termômetro das manchetes')}>
            <div className="termometro">
              <div className="alta-fundo" style={{ width: `${(contagem.positivo / total) * 100}%` }} />
              <div className="neutro-fundo" style={{ width: `${(contagem.neutro / total) * 100}%` }} />
              <div className="baixa-fundo" style={{ width: `${(contagem.negativo / total) * 100}%` }} />
            </div>
            <p className="secundario">
              {t('{pos} positivas · {neu} neutras · {neg} negativas.', {
                pos: contagem.positivo,
                neu: contagem.neutro,
                neg: contagem.negativo,
              })}{' '}
              {t('Classificação automática por palavras-chave; serve como termômetro, não como verdade.')}
            </p>
          </Cartao>
          <Cartao titulo={t('Em alta nas manchetes')}>
            <div className="nuvem">
              {r.dados?.tendencias.map((t) => (
                <span key={t.termo} className="etiqueta" style={{ fontSize: `${0.8 + Math.min(t.vezes, 8) * 0.08}rem` }}>
                  {t.termo} <small>{t.vezes}</small>
                </span>
              ))}
            </div>
          </Cartao>
        </div>
        <Cartao titulo={t('Últimas')}>
          <Estado vazio={r.dados?.noticias.length === 0 && ((r.dados as { aviso?: string })?.aviso ?? t('Nenhuma notícia.'))}>
            <ul className="noticias">
              {r.dados?.noticias.map((n) => (
                <li key={n.link}>
                  <span className={`sentimento ${n.sentimento}`} title={t(n.sentimento)} />
                  <a href={n.link} target="_blank" rel="noreferrer noopener">
                    {n.titulo}
                  </a>
                  <span className="secundario">
                    {' '}
                    · {n.fonte}
                    {n.publicadaEm && ` · ${formatarData(n.publicadaEm, true)}`}
                  </span>
                  {n.tickers.map((t) => (
                    <button key={t} className="etiqueta" onClick={() => setTicker(t)}>
                      {t}
                    </button>
                  ))}
                </li>
              ))}
            </ul>
          </Estado>
        </Cartao>
      </Estado>
    </div>
  );
}
