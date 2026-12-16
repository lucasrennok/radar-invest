import {
  compararRendaFixa,
  formatarNumero,
  formatarPercentual,
  formatarReais,
  jurosCompostos,
  numeroMagico,
  precoMedio,
  precoTetoBazin,
  projetarRendaVariavel,
  simularRendaFixa,
  valorJustoGraham,
  type TipoRendaFixa,
} from '@radar/shared';
import { useMemo, useState } from 'react';
import { GraficoEvolucao } from '../componentes/Grafico';
import { Aviso, Campo, Cartao } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { lerNumero, useCarregar } from '../lib/hooks';

type Aba = 'fixa' | 'comparar' | 'juros' | 'variavel' | 'medio' | 'valuation';
const ABAS: [Aba, string][] = [
  ['fixa', 'Renda fixa'],
  ['comparar', 'Comparar títulos'],
  ['juros', 'Juros compostos'],
  ['variavel', 'Ações e FIIs'],
  ['medio', 'Preço médio'],
  ['valuation', 'Preço teto'],
];

function Num({ rotulo, valor, set, dica }: { rotulo: string; valor: string; set: (v: string) => void; dica?: string }) {
  return (
    <Campo rotulo={rotulo} dica={dica}>
      <input value={valor} onChange={(e) => set(e.target.value)} inputMode="decimal" />
    </Campo>
  );
}

function tentar<T>(fn: () => T): { ok: T; erro?: undefined } | { ok?: undefined; erro: string } {
  try {
    return { ok: fn() };
  } catch (e) {
    return { erro: (e as Error).message };
  }
}

function Resultado({ linhas }: { linhas: [string, string, string?][] }) {
  return (
    <dl className="metricas grande">
      {linhas.map(([r, v, cls]) => (
        <div key={r} className="par">
          <dt>{r}</dt>
          <dd className={cls}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Calculadoras() {
  const { api } = useApp();
  const [aba, setAba] = useState<Aba>('fixa');
  const ind = useCarregar(() => api.indicadores(), [api]);
  const taxa = (c: string, padrao: number) => (ind.dados?.find((i) => i.codigo === c)?.valor ?? padrao) / 100;
  const cdi = taxa('cdi', 14.15);
  const ipca = taxa('ipca', 4.6);
  const selic = taxa('selic', 14.25);

  return (
    <div className="pagina">
      <h1>🧮 Calculadoras</h1>
      <p className="secundario">
        Usando CDI {formatarPercentual(cdi).replace('+', '')} · IPCA {formatarPercentual(ipca).replace('+', '')} · Selic{' '}
        {formatarPercentual(selic).replace('+', '')} {ind.dados ? '(Banco Central)' : '(valores de referência)'}
      </p>
      <div className="abas">
        {ABAS.map(([id, nome]) => (
          <button key={id} className={aba === id ? 'ativo' : ''} onClick={() => setAba(id)}>
            {nome}
          </button>
        ))}
      </div>
      {aba === 'fixa' && <RendaFixa cdi={cdi} ipca={ipca} selic={selic} />}
      {aba === 'comparar' && <Comparar cdi={cdi} ipca={ipca} selic={selic} />}
      {aba === 'juros' && <Juros />}
      {aba === 'variavel' && <Variavel />}
      {aba === 'medio' && <PrecoMedio />}
      {aba === 'valuation' && <Valuation />}
      <Aviso />
    </div>
  );
}

function RendaFixa({ cdi, ipca, selic }: { cdi: number; ipca: number; selic: number }) {
  const [tipo, setTipo] = useState<TipoRendaFixa>('pos_cdi');
  const [inicial, setInicial] = useState('10000');
  const [aporte, setAporte] = useState('500');
  const [meses, setMeses] = useState('24');
  const [taxaTxt, setTaxa] = useState('110');
  const [isento, setIsento] = useState(false);

  const r = useMemo(
    () =>
      tentar(() =>
        simularRendaFixa({
          tipo,
          valorInicial: lerNumero(inicial),
          aporteMensal: lerNumero(aporte) || 0,
          meses: Math.round(lerNumero(meses)),
          taxa: lerNumero(taxaTxt) / 100,
          cdiAnual: cdi,
          ipcaAnual: ipca,
          selicAnual: selic,
          isentoIR: isento || tipo === 'poupanca',
        }),
      ),
    [tipo, inicial, aporte, meses, taxaTxt, isento, cdi, ipca, selic],
  );

  const rotuloTaxa = { pos_cdi: '% do CDI', pre: 'Taxa ao ano (%)', ipca: 'IPCA + (% a.a.)', poupanca: '' }[tipo];
  return (
    <div className="grade-2">
      <Cartao titulo="Simulação">
        <Campo rotulo="Tipo">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoRendaFixa)}>
            <option value="pos_cdi">Pós-fixado (CDB, LCI, LCA, Tesouro Selic)</option>
            <option value="pre">Prefixado</option>
            <option value="ipca">IPCA+ (Tesouro IPCA, CDB IPCA)</option>
            <option value="poupanca">Poupança</option>
          </select>
        </Campo>
        <div className="grade-campos">
          <Num rotulo="Valor inicial (R$)" valor={inicial} set={setInicial} />
          <Num rotulo="Aporte mensal (R$)" valor={aporte} set={setAporte} />
          <Num rotulo="Prazo (meses)" valor={meses} set={setMeses} />
          {tipo !== 'poupanca' && <Num rotulo={rotuloTaxa} valor={taxaTxt} set={setTaxa} />}
        </div>
        {tipo !== 'poupanca' && (
          <label className="check">
            <input type="checkbox" checked={isento} onChange={(e) => setIsento(e.target.checked)} /> Isento de IR (LCI, LCA, CRI, CRA,
            debênture incentivada)
          </label>
        )}
      </Cartao>
      <Cartao titulo="Resultado">
        {!r.ok ? (
          <p className="erro">{r.erro}</p>
        ) : (
          <>
            <Resultado
              linhas={[
                ['Total investido', formatarReais(r.ok.totalInvestido)],
                ['Valor bruto', formatarReais(r.ok.valorBruto)],
                ['Imposto de renda', `− ${formatarReais(r.ok.impostoRenda)}`, 'baixa'],
                ['IOF', `− ${formatarReais(r.ok.iof)}`, 'baixa'],
                ['Valor líquido', formatarReais(r.ok.valorLiquido), 'destaque'],
                [
                  'Rendimento líquido',
                  `${formatarReais(r.ok.rendimentoLiquido)} (${formatarPercentual(r.ok.rentabilidadeLiquida)})`,
                  'alta',
                ],
              ]}
            />
            <GraficoEvolucao
              dados={r.ok.evolucao.map((p) => ({ mes: p.mes, investido: p.investido, bruto: p.bruto }))}
              chaves={[
                { chave: 'bruto', nome: 'Valor bruto', cor: 'var(--alta)' },
                { chave: 'investido', nome: 'Investido', cor: 'var(--texto-2)' },
              ]}
            />
          </>
        )}
      </Cartao>
    </div>
  );
}

function Comparar({ cdi, ipca, selic }: { cdi: number; ipca: number; selic: number }) {
  const [valor, setValor] = useState('10000');
  const [meses, setMeses] = useState('24');
  const [cdb, setCdb] = useState('110');
  const [lci, setLci] = useState('92');
  const [pre, setPre] = useState('13,5');
  const [ipcaMais, setIpcaMais] = useState('7');
  const r = useMemo(
    () =>
      tentar(() =>
        compararRendaFixa(
          { valorInicial: lerNumero(valor), meses: Math.round(lerNumero(meses)), cdiAnual: cdi, ipcaAnual: ipca, selicAnual: selic },
          [
            { nome: `CDB ${cdb}% do CDI`, tipo: 'pos_cdi', taxa: lerNumero(cdb) / 100 },
            { nome: `LCI/LCA ${lci}% do CDI (isenta)`, tipo: 'pos_cdi', taxa: lerNumero(lci) / 100, isentoIR: true },
            { nome: 'Tesouro Selic (100% CDI aprox.)', tipo: 'pos_cdi', taxa: 1 },
            { nome: `Prefixado ${pre}% a.a.`, tipo: 'pre', taxa: lerNumero(pre) / 100 },
            { nome: `IPCA + ${ipcaMais}%`, tipo: 'ipca', taxa: lerNumero(ipcaMais) / 100 },
            { nome: 'Poupança', tipo: 'poupanca', taxa: 0, isentoIR: true },
          ],
        ),
      ),
    [valor, meses, cdb, lci, pre, ipcaMais, cdi, ipca, selic],
  );
  return (
    <Cartao titulo="Qual rende mais no seu prazo?">
      <div className="grade-campos">
        <Num rotulo="Valor (R$)" valor={valor} set={setValor} />
        <Num rotulo="Prazo (meses)" valor={meses} set={setMeses} />
        <Num rotulo="CDB (% CDI)" valor={cdb} set={setCdb} />
        <Num rotulo="LCI/LCA (% CDI)" valor={lci} set={setLci} />
        <Num rotulo="Prefixado (% a.a.)" valor={pre} set={setPre} />
        <Num rotulo="IPCA + (% a.a.)" valor={ipcaMais} set={setIpcaMais} />
      </div>
      {!r.ok ? (
        <p className="erro">{r.erro}</p>
      ) : (
        <table className="tabela">
          <thead>
            <tr>
              <th>#</th>
              <th>Título</th>
              <th className="num">Líquido</th>
              <th className="num">Rendimento</th>
              <th className="num">IR</th>
            </tr>
          </thead>
          <tbody>
            {r.ok.map((o, i) => (
              <tr key={o.nome} className={i === 0 ? 'vencedor' : ''}>
                <td>{i + 1}º</td>
                <td>{o.nome}</td>
                <td className="num">{formatarReais(o.resultado.valorLiquido)}</td>
                <td className="num alta">{formatarPercentual(o.resultado.rentabilidadeLiquida)}</td>
                <td className="num secundario">{formatarReais(o.resultado.impostoRenda)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="secundario">Taxas futuras do CDI e do IPCA são consideradas constantes; o resultado real muda com elas.</p>
    </Cartao>
  );
}

function Juros() {
  const [inicial, setInicial] = useState('1000');
  const [aporte, setAporte] = useState('300');
  const [taxa, setTaxa] = useState('10');
  const [anos, setAnos] = useState('10');
  const r = useMemo(
    () =>
      tentar(() =>
        jurosCompostos({
          valorInicial: lerNumero(inicial),
          aporteMensal: lerNumero(aporte) || 0,
          taxaAnual: lerNumero(taxa) / 100,
          meses: Math.round(lerNumero(anos) * 12),
        }),
      ),
    [inicial, aporte, taxa, anos],
  );
  return (
    <div className="grade-2">
      <Cartao titulo="Juros compostos">
        <div className="grade-campos">
          <Num rotulo="Valor inicial (R$)" valor={inicial} set={setInicial} />
          <Num rotulo="Aporte mensal (R$)" valor={aporte} set={setAporte} />
          <Num rotulo="Taxa anual (%)" valor={taxa} set={setTaxa} />
          <Num rotulo="Prazo (anos)" valor={anos} set={setAnos} />
        </div>
      </Cartao>
      <Cartao titulo="Resultado">
        {!r.ok ? (
          <p className="erro">{r.erro}</p>
        ) : (
          <>
            <Resultado
              linhas={[
                ['Total investido', formatarReais(r.ok.totalInvestido)],
                ['Juros ganhos', formatarReais(r.ok.juros), 'alta'],
                ['Valor final', formatarReais(r.ok.valorFinal), 'destaque'],
              ]}
            />
            <GraficoEvolucao
              dados={r.ok.evolucao}
              chaves={[
                { chave: 'total', nome: 'Total', cor: 'var(--destaque)' },
                { chave: 'investido', nome: 'Investido', cor: 'var(--texto-2)' },
              ]}
            />
          </>
        )}
      </Cartao>
    </div>
  );
}

function Variavel() {
  const [preco, setPreco] = useState('10');
  const [qtd, setQtd] = useState('100');
  const [dy, setDy] = useState('11');
  const [valorizacao, setValorizacao] = useState('3');
  const [aporte, setAporte] = useState('500');
  const [anos, setAnos] = useState('10');
  const [reinvestir, setReinvestir] = useState(true);
  const r = useMemo(
    () =>
      tentar(() =>
        projetarRendaVariavel({
          preco: lerNumero(preco),
          quantidade: lerNumero(qtd) || 0,
          dividendYield: lerNumero(dy) / 100,
          valorizacaoAnual: lerNumero(valorizacao) / 100,
          aporteMensal: lerNumero(aporte) || 0,
          meses: Math.round(lerNumero(anos) * 12),
          reinvestirDividendos: reinvestir,
        }),
      ),
    [preco, qtd, dy, valorizacao, aporte, anos, reinvestir],
  );
  return (
    <div className="grade-2">
      <Cartao titulo="Projeção de ações / FIIs">
        <div className="grade-campos">
          <Num rotulo="Preço atual (R$)" valor={preco} set={setPreco} />
          <Num rotulo="Quantidade que já tem" valor={qtd} set={setQtd} />
          <Num rotulo="Dividend yield anual (%)" valor={dy} set={setDy} />
          <Num rotulo="Valorização anual (%)" valor={valorizacao} set={setValorizacao} dica="Estimativa sua; pode ser 0 ou negativa." />
          <Num rotulo="Aporte mensal (R$)" valor={aporte} set={setAporte} />
          <Num rotulo="Prazo (anos)" valor={anos} set={setAnos} />
        </div>
        <label className="check">
          <input type="checkbox" checked={reinvestir} onChange={(e) => setReinvestir(e.target.checked)} /> Reinvestir dividendos
        </label>
      </Cartao>
      <Cartao titulo="Resultado (estimativa)">
        {!r.ok ? (
          <p className="erro">{r.erro}</p>
        ) : (
          <>
            <Resultado
              linhas={[
                ['Total investido', formatarReais(r.ok.totalInvestido)],
                ['Patrimônio final', formatarReais(r.ok.patrimonioFinal), 'destaque'],
                ['Cotas/ações no fim', formatarNumero(r.ok.quantidadeFinal)],
                ['Dividendos recebidos', formatarReais(r.ok.dividendosRecebidos), 'alta'],
                ['Renda mensal no fim', formatarReais(r.ok.rendaMensalFinal), 'alta'],
              ]}
            />
            <GraficoEvolucao dados={r.ok.evolucao} chaves={[{ chave: 'patrimonio', nome: 'Patrimônio', cor: 'var(--destaque)' }]} />
          </>
        )}
      </Cartao>
    </div>
  );
}

function PrecoMedio() {
  const [qtdAtual, setQtdAtual] = useState('100');
  const [pmAtual, setPmAtual] = useState('25');
  const [qtdNova, setQtdNova] = useState('50');
  const [precoNovo, setPrecoNovo] = useState('20');
  const pm = precoMedio(lerNumero(qtdAtual) || 0, lerNumero(pmAtual) || 0, lerNumero(qtdNova) || 0, lerNumero(precoNovo) || 0);
  return (
    <Cartao titulo="Preço médio depois da compra">
      <div className="grade-campos">
        <Num rotulo="Quantidade atual" valor={qtdAtual} set={setQtdAtual} />
        <Num rotulo="Preço médio atual (R$)" valor={pmAtual} set={setPmAtual} />
        <Num rotulo="Quantidade comprada" valor={qtdNova} set={setQtdNova} />
        <Num rotulo="Preço da compra (R$)" valor={precoNovo} set={setPrecoNovo} />
      </div>
      <Resultado
        linhas={[
          ['Novo preço médio', formatarReais(pm), 'destaque'],
          ['Quantidade total', formatarNumero((lerNumero(qtdAtual) || 0) + (lerNumero(qtdNova) || 0))],
        ]}
      />
    </Cartao>
  );
}

function Valuation() {
  const [div, setDiv] = useState('2,40');
  const [minimo, setMinimo] = useState('6');
  const [lpa, setLpa] = useState('4');
  const [vpa, setVpa] = useState('20');
  const [cota, setCota] = useState('100');
  const [rendMes, setRendMes] = useState('0,85');
  const nm = numeroMagico(lerNumero(cota), lerNumero(rendMes));
  return (
    <div className="grade-2">
      <Cartao titulo="Preço teto (Bazin) e valor justo (Graham)">
        <div className="grade-campos">
          <Num rotulo="Dividendos por ação em 12 meses (R$)" valor={div} set={setDiv} />
          <Num rotulo="Rendimento mínimo desejado (%)" valor={minimo} set={setMinimo} />
          <Num rotulo="LPA (lucro por ação)" valor={lpa} set={setLpa} />
          <Num rotulo="VPA (valor patrimonial por ação)" valor={vpa} set={setVpa} />
        </div>
        <Resultado
          linhas={[
            ['Preço teto (Bazin)', formatarReais(precoTetoBazin(lerNumero(div), lerNumero(minimo) / 100)), 'destaque'],
            ['Valor justo (Graham)', formatarReais(valorJustoGraham(lerNumero(lpa), lerNumero(vpa)))],
          ]}
        />
      </Cartao>
      <Cartao titulo="Número mágico do FII">
        <p className="secundario">Quantas cotas para o rendimento do mês comprar uma cota nova sozinho.</p>
        <div className="grade-campos">
          <Num rotulo="Preço da cota (R$)" valor={cota} set={setCota} />
          <Num rotulo="Rendimento mensal por cota (R$)" valor={rendMes} set={setRendMes} />
        </div>
        <Resultado
          linhas={[
            ['Número mágico', nm == null ? '—' : `${nm} cotas`, 'destaque'],
            ['Investimento necessário', formatarReais(nm == null ? null : nm * lerNumero(cota))],
          ]}
        />
      </Cartao>
    </div>
  );
}
