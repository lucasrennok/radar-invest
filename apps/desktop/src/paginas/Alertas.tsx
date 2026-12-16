import { Trash2 } from 'lucide-react';
import { condicoesAlerta, formatarPercentual, formatarReais, type CondicaoAlerta, formatarData } from '@radar/shared';
import { useState, type FormEvent } from 'react';
import { Campo, Cartao, Estado } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { lerNumero, useCarregar } from '../lib/hooks';
import { useT } from '../i18n';

export const nomesCondicao: Record<CondicaoAlerta, string> = {
  preco_acima: 'Preço sobe acima de (R$)',
  preco_abaixo: 'Preço cai abaixo de (R$)',
  variacao_dia_acima: 'Alta no dia maior que (%)',
  variacao_dia_abaixo: 'Queda no dia maior que (%)',
};

export function Alertas({ tickerInicial = '' }: { tickerInicial?: string }) {
  const t = useT();
  const { api } = useApp();
  const lista = useCarregar(() => api.alertas(), [api]);
  const [ticker, setTicker] = useState(tickerInicial);
  const [condicao, setCondicao] = useState<CondicaoAlerta>('preco_abaixo');
  const [valor, setValor] = useState('');
  const [repetir, setRepetir] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function criar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    let v = lerNumero(valor);
    if (condicao === 'variacao_dia_abaixo' && v > 0) v = -v; // "queda de 5%" vira -5
    try {
      await api.criarAlerta({ ticker, condicao, valor: v, repetir });
      setValor('');
      await lista.recarregar(true);
    } catch (err) {
      setErro((err as Error).message);
    }
  }

  const descricao = (c: CondicaoAlerta, v: number) => (c.startsWith('preco') ? formatarReais(v) : formatarPercentual(v, 1, true));

  return (
    <div className="pagina">
      <p className="secundario">{t('Você recebe a notificação no desktop e no celular, porque estão na mesma conta.')}</p>
      <Cartao titulo={t('Novo alerta')}>
        <form className="linha-form" onSubmit={criar}>
          <Campo rotulo={t('Ativo')}>
            <input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} placeholder="PETR4" required maxLength={8} />
          </Campo>
          <Campo rotulo={t('Quando')}>
            <select value={condicao} onChange={(e) => setCondicao(e.target.value as CondicaoAlerta)}>
              {condicoesAlerta.map((c) => (
                <option key={c} value={c}>
                  {t(nomesCondicao[c])}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo={t('Valor')}>
            <input
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              inputMode="decimal"
              placeholder={condicao.startsWith('preco') ? '30,00' : '5'}
              required
            />
          </Campo>
          <label className="check">
            <input type="checkbox" checked={repetir} onChange={(e) => setRepetir(e.target.checked)} /> {t('Repetir (no máx. 1x por hora)')}
          </label>
          <button className="primario">{t('Criar')}</button>
        </form>
        {erro && <p className="erro">{erro}</p>}
      </Cartao>
      <Cartao titulo={t('Meus alertas')}>
        <Estado carregando={lista.carregando} erro={lista.erro} vazio={lista.dados?.length === 0 && t('Nenhum alerta ainda.')}>
          <table className="tabela">
            <tbody>
              {lista.dados?.map((a) => (
                <tr key={a.id} className={a.ativo ? '' : 'apagado'}>
                  <td>
                    <strong>{a.ticker}</strong>
                  </td>
                  <td>
                    {t(nomesCondicao[a.condicao]).replace(/ \(.*\)/, '')} {descricao(a.condicao, a.valor)}
                  </td>
                  <td className="secundario">
                    {a.repetir ? 'repete' : t('uma vez')}
                    {a.ultimoDisparoEm && ` · ${t('disparou {quando}', { quando: formatarData(a.ultimoDisparoEm, true) })}`}
                  </td>
                  <td className="num">
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={a.ativo}
                        onChange={async (e) => {
                          await api.atualizarAlerta(a.id, { ativo: e.target.checked });
                          await lista.recarregar(true);
                        }}
                      />
                      {t('ativo')}
                    </label>
                    <button
                      className="link perigo"
                      onClick={async () => {
                        await api.removerAlerta(a.id);
                        await lista.recarregar(true);
                      }}
                    >
                      <Trash2 size={17} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Estado>
      </Cartao>
    </div>
  );
}
