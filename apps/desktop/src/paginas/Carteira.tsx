import { formatarPercentual, formatarReais, type LinhaCarteira, type Posicao } from '@radar/shared';
import { useState, type FormEvent } from 'react';
import { usePedirTexto } from '../componentes/Dialogo';
import { Aviso, Campo, Cartao, Estado, Variacao } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { lerNumero, useCarregar } from '../lib/hooks';
import { ir } from '../lib/rota';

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
      titulo: `Vender ${l.ticker}`,
      mensagem: `Você tem ${l.quantidade}. Quantas saíram da carteira?`,
      confirmar: 'Registrar venda',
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
      titulo: `Dividend yield de ${l.ticker}`,
      mensagem: 'Rendimento anual esperado em %, para estimar a renda mensal. Vazio para tirar.',
      valor: p.dividendYield != null ? String(p.dividendYield * 100).replace('.', ',') : '',
      confirmar: 'Salvar',
    });
    if (texto === null) return;
    await api.ajustarPosicao(p.id, { dividendYield: texto.trim() ? lerNumero(texto) / 100 : null });
    await dados.recarregar(true);
  }

  const r = dados.dados?.resumo;
  return (
    <div className="pagina">
      <h1>💼 Carteira</h1>
      <p className="secundario">Registre o que você já tem para acompanhar resultado, alocação e renda. O app não compra nem vende nada.</p>
      <Estado carregando={dados.carregando} erro={dados.erro}>
        {r && (
          <div className="grade-4">
            <div className="cartao mini">
              <span className="secundario">Patrimônio</span>
              <strong>{formatarReais(r.valorAtual)}</strong>
              <span className={cor(r.variacaoDiaValor)}>
                {formatarReais(r.variacaoDiaValor)} hoje ({formatarPercentual(r.variacaoDiaPct, 2, true)})
              </span>
            </div>
            <div className="cartao mini">
              <span className="secundario">Investido</span>
              <strong>{formatarReais(r.investido)}</strong>
            </div>
            <div className="cartao mini">
              <span className="secundario">Resultado</span>
              <strong className={cor(r.resultado)}>{formatarReais(r.resultado)}</strong>
              <Variacao valor={r.resultadoPct} />
            </div>
            <div className="cartao mini">
              <span className="secundario">Renda mensal estimada</span>
              <strong className="alta">{formatarReais(r.rendaMensalEstimada)}</strong>
              <span className="secundario">pelo dividend yield informado</span>
            </div>
          </div>
        )}
      </Estado>

      <Cartao titulo="Registrar compra">
        <form className="linha-form" onSubmit={comprar}>
          <Campo rotulo="Ativo">
            <input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} placeholder="PETR4" required maxLength={8} />
          </Campo>
          <Campo rotulo="Quantidade">
            <input value={quantidade} onChange={(e) => setQuantidade(e.target.value)} inputMode="decimal" required />
          </Campo>
          <Campo rotulo="Preço pago (R$)">
            <input value={preco} onChange={(e) => setPreco(e.target.value)} inputMode="decimal" required />
          </Campo>
          <Campo rotulo="DY anual % (opcional)">
            <input value={dy} onChange={(e) => setDy(e.target.value)} inputMode="decimal" placeholder="12" />
          </Campo>
          <button className="primario">Adicionar</button>
        </form>
        {erro && <p className="erro">{erro}</p>}
      </Cartao>

      {r && r.linhas.length > 0 && (
        <Cartao titulo="Alocação">
          <div className="barra-alocacao" role="img" aria-label="Alocação por tipo">
            {r.alocacao.map((a) => (
              <div
                key={a.tipo}
                style={{ width: `${a.peso}%`, background: corTipo[a.tipo] }}
                title={`${nomeTipo[a.tipo]} ${a.peso.toFixed(1)}%`}
              />
            ))}
          </div>
          <div className="legenda">
            {r.alocacao.map((a) => (
              <span key={a.tipo}>
                <span className="bolinha" style={{ background: corTipo[a.tipo] }} /> {nomeTipo[a.tipo]}{' '}
                {a.peso.toFixed(1).replace('.', ',')}%
              </span>
            ))}
          </div>
          {r.maiorConcentracao && r.maiorConcentracao.peso > 30 && r.linhas.length > 1 && (
            <p className="atencao">
              ! {r.maiorConcentracao.ticker} é {r.maiorConcentracao.peso.toFixed(0)}% da carteira. Concentração alta aumenta o risco.
            </p>
          )}
        </Cartao>
      )}

      <Cartao titulo="Posições">
        <Estado vazio={r?.linhas.length === 0 && 'Nenhuma posição ainda. Registre a primeira compra acima.'}>
          <table className="tabela">
            <thead>
              <tr>
                <th>Ativo</th>
                <th className="num">Qtd.</th>
                <th className="num">Preço médio</th>
                <th className="num">Atual</th>
                <th className="num">Dia</th>
                <th className="num">Valor</th>
                <th className="num">Resultado</th>
                <th className="num">Peso</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {r?.linhas.map((l) => (
                <tr key={l.ticker}>
                  <td className="clicavel" onClick={() => ir(`/ativo/${l.ticker}`)}>
                    <strong>{l.ticker}</strong>
                  </td>
                  <td className="num">{l.quantidade.toLocaleString('pt-BR')}</td>
                  <td className="num">{formatarReais(l.precoMedio)}</td>
                  <td className="num">{formatarReais(l.precoAtual)}</td>
                  <td className="num">
                    <Variacao valor={l.variacaoDia} />
                  </td>
                  <td className="num">{formatarReais(l.valorAtual)}</td>
                  <td className={`num ${cor(l.resultado)}`}>
                    {formatarReais(l.resultado)} <small>({formatarPercentual(l.resultadoPct, 1, true)})</small>
                  </td>
                  <td className="num">{l.peso.toFixed(1).replace('.', ',')}%</td>
                  <td className="num">
                    <button className="link" onClick={() => ajustarDy(l)} title="Dividend yield">
                      DY
                    </button>
                    <button className="link perigo" onClick={() => vender(l)}>
                      Vender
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
