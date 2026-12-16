import { TriangleAlert } from 'lucide-react';
import { formatarPercentual, formatarReais, type LinhaCarteira, type Posicao, formatarNumero } from '@radar/shared';
import { useState, type FormEvent } from 'react';
import { usePedirTexto } from '../componentes/Dialogo';
import { Aviso, Campo, Cartao, Estado, Variacao } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { lerNumero, useCarregar } from '../lib/hooks';
import { ir } from '../lib/rota';
import { useT } from '../i18n';

const nomeTipo: Record<Posicao['tipo'], string> = { acao: 'Ações', fii: 'FIIs', etf: 'ETFs', bdr: 'BDRs', indice: 'Índices' };
const corTipo: Record<Posicao['tipo'], string> = {
  acao: 'var(--destaque)',
  fii: 'var(--alta)',
  etf: '#b083f0',
  bdr: 'var(--atencao)',
  indice: 'var(--texto-2)',
};
const cor = (v: number) => (v > 0 ? 'alta' : v < 0 ? 'baixa' : 'neutro');

export function Carteira() {
  const t = useT();
  const { api } = useApp();
  const pedirTexto = usePedirTexto();
  const dados = useCarregar(() => api.carteira(), [api], 60_000);
  const [ticker, setTicker] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [preco, setPreco] = useState('');
  const [dy, setDy] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  async function comprar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    try {
      const t = ticker.trim().toUpperCase();
      await api.registrarCompra({
        ticker: t,
        tipo: /11$/.test(t) ? 'fii' : 'acao',
        quantidade: lerNumero(quantidade),
        preco: lerNumero(preco),
        dividendYield: dy.trim() ? lerNumero(dy) / 100 : undefined,
      });
      setTicker('');
      setQuantidade('');
      setPreco('');
      setDy('');
      await dados.recarregar(true);
    } catch (err) {
      setErro((err as Error).message);
    }
  }

  const posicaoDe = (l: LinhaCarteira) => dados.dados?.posicoes.find((p) => p.ticker === l.ticker);

  async function vender(l: LinhaCarteira) {
    const p = posicaoDe(l);
    if (!p) return;
    const texto = await pedirTexto({
      titulo: t('Vender {ticker}', { ticker: l.ticker }),
      mensagem: t('Você tem {qtd}. Quantas saíram da carteira?', { qtd: formatarNumero(l.quantidade) }),
      confirmar: t('Registrar venda'),
    });
    if (!texto) return;
    try {
      await api.ajustarPosicao(p.id, { vender: lerNumero(texto) });
      await dados.recarregar(true);
    } catch (err) {
      setErro((err as Error).message);
    }
  }

  async function ajustarDy(l: LinhaCarteira) {
    const p = posicaoDe(l);
    if (!p) return;
    const texto = await pedirTexto({
      titulo: t('Dividend yield de {ticker}', { ticker: l.ticker }),
      mensagem: t('Rendimento anual esperado em %, para estimar a renda mensal. Vazio para tirar.'),
      valor: p.dividendYield != null ? String(p.dividendYield * 100).replace('.', ',') : '',
      confirmar: t('Salvar'),
    });
    if (texto === null) return;
    await api.ajustarPosicao(p.id, { dividendYield: texto.trim() ? lerNumero(texto) / 100 : null });
    await dados.recarregar(true);
  }

  const r = dados.dados?.resumo;
  return (
    <div className="pagina">
      <p className="secundario">
        {t('Registre o que você já tem para acompanhar resultado, alocação e renda. O app não compra nem vende nada.')}
      </p>
      <Estado carregando={dados.carregando} erro={dados.erro}>
        {r && (
          <div className="grade-4">
            <div className="cartao mini">
              <span className="secundario">{t('Patrimônio')}</span>
              <strong>{formatarReais(r.valorAtual)}</strong>
              <span className={cor(r.variacaoDiaValor)}>
                {t('{valor} hoje ({pct})', {
                  valor: formatarReais(r.variacaoDiaValor),
                  pct: formatarPercentual(r.variacaoDiaPct, 2, true),
                })}
              </span>
            </div>
            <div className="cartao mini">
              <span className="secundario">{t('Investido')}</span>
              <strong>{formatarReais(r.investido)}</strong>
            </div>
            <div className="cartao mini">
              <span className="secundario">{t('Resultado')}</span>
              <strong className={cor(r.resultado)}>{formatarReais(r.resultado)}</strong>
              <Variacao valor={r.resultadoPct} />
            </div>
            <div className="cartao mini">
              <span className="secundario">{t('Renda mensal estimada')}</span>
              <strong className="alta">{formatarReais(r.rendaMensalEstimada)}</strong>
              <span className="secundario">{t('pelo dividend yield informado')}</span>
            </div>
          </div>
        )}
      </Estado>

      <Cartao titulo={t('Registrar compra')}>
        <form className="linha-form" onSubmit={comprar}>
          <Campo rotulo={t('Ativo')}>
            <input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} placeholder="PETR4" required maxLength={8} />
          </Campo>
          <Campo rotulo={t('Quantidade')}>
            <input value={quantidade} onChange={(e) => setQuantidade(e.target.value)} inputMode="decimal" required />
          </Campo>
          <Campo rotulo={t('Preço pago (R$)')}>
            <input value={preco} onChange={(e) => setPreco(e.target.value)} inputMode="decimal" required />
          </Campo>
          <Campo rotulo={t('DY anual % (opcional)')}>
            <input value={dy} onChange={(e) => setDy(e.target.value)} inputMode="decimal" placeholder="12" />
          </Campo>
          <button className="primario">{t('Adicionar')}</button>
        </form>
        {erro && <p className="erro">{erro}</p>}
      </Cartao>

      {r && r.linhas.length > 0 && (
        <Cartao titulo={t('Alocação')}>
          <div className="barra-alocacao" role="img" aria-label={t('Alocação por tipo')}>
            {r.alocacao.map((a) => (
              <div
                key={a.tipo}
                style={{ width: `${a.peso}%`, background: corTipo[a.tipo] }}
                title={`${t(nomeTipo[a.tipo])} ${formatarNumero(a.peso)}%`}
              />
            ))}
          </div>
          <div className="legenda">
            {r.alocacao.map((a) => (
              <span key={a.tipo}>
                <span className="bolinha" style={{ background: corTipo[a.tipo] }} /> {t(nomeTipo[a.tipo])}{' '}
                {formatarNumero(Number(a.peso.toFixed(1)))}%
              </span>
            ))}
          </div>
          {r.maiorConcentracao && r.maiorConcentracao.peso > 30 && r.linhas.length > 1 && (
            <p className="atencao com-icone">
              <TriangleAlert size={17} />
              {t('{ticker} é {peso}% da carteira. Concentração alta aumenta o risco.', {
                ticker: r.maiorConcentracao.ticker,
                peso: r.maiorConcentracao.peso.toFixed(0),
              })}
            </p>
          )}
        </Cartao>
      )}

      <Cartao titulo={t('Posições')}>
        <Estado vazio={r?.linhas.length === 0 && t('Nenhuma posição ainda. Registre a primeira compra acima.')}>
          <table className="tabela">
            <thead>
              <tr>
                <th>{t('Ativo')}</th>
                <th className="num">{t('Qtd.')}</th>
                <th className="num">{t('Preço médio')}</th>
                <th className="num">{t('Atual')}</th>
                <th className="num">{t('Dia')}</th>
                <th className="num">{t('Valor')}</th>
                <th className="num">{t('Resultado')}</th>
                <th className="num">{t('Peso')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {r?.linhas.map((l) => (
                <tr key={l.ticker}>
                  <td className="clicavel" onClick={() => ir(`/ativo/${l.ticker}`)}>
                    <strong>{l.ticker}</strong>
                  </td>
                  <td className="num">{formatarNumero(l.quantidade)}</td>
                  <td className="num">{formatarReais(l.precoMedio)}</td>
                  <td className="num">{formatarReais(l.precoAtual)}</td>
                  <td className="num">
                    <Variacao valor={l.variacaoDia} />
                  </td>
                  <td className="num">{formatarReais(l.valorAtual)}</td>
                  <td className={`num ${cor(l.resultado)}`}>
                    {formatarReais(l.resultado)} <small>({formatarPercentual(l.resultadoPct, 1, true)})</small>
                  </td>
                  <td className="num">{formatarNumero(Number(l.peso.toFixed(1)))}%</td>
                  <td className="num">
                    <button className="link" onClick={() => ajustarDy(l)} title={t('Dividend yield')}>
                      {t('DY')}
                    </button>
                    <button className="link perigo" onClick={() => vender(l)}>
                      {t('Vender')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Estado>
      </Cartao>
      <Aviso />
    </div>
  );
}
