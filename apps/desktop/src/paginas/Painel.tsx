import { formatarNumero, formatarReais, type Cotacao, formatarData } from '@radar/shared';
import { BuscaAtivo } from '../componentes/BuscaAtivo';
import { Aviso, Cartao, Estado, Variacao } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { useCarregar } from '../lib/hooks';
import { ir } from '../lib/rota';
import { useT } from '../i18n';

function ListaCotacoes({ itens }: { itens: Cotacao[] }) {
  return (
    <table className="tabela">
      <tbody>
        {itens.map((c) => (
          <tr key={c.ticker} onClick={() => ir(`/ativo/${c.ticker}`)} className="clicavel">
            <td>
              <strong>{c.ticker}</strong>
              <div className="secundario">{c.nome}</div>
            </td>
            <td className="num">{formatarReais(c.preco)}</td>
            <td className="num">
              <Variacao valor={c.variacaoDia} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Painel() {
  const t = useT();
  const { api, usuario } = useApp();
  const geral = useCarregar(() => api.visaoGeral(), [api], 60_000);
  const favoritos = useCarregar(
    async () => {
      const favs = await api.favoritos();
      return favs.length ? api.cotacoes(favs.map((f) => f.ticker).slice(0, 50)) : [];
    },
    [api],
    60_000,
  );

  return (
    <div className="pagina">
      <div className="topo">
        <h1>
          {t('Olá,')} {usuario?.nome.split(' ')[0]} 👋
        </h1>
        <BuscaAtivo aoEscolher={(t) => ir(`/ativo/${t}`)} />
      </div>

      <Estado carregando={geral.carregando} erro={geral.erro}>
        <div className="grade-4">
          {geral.dados?.indices.map((i) => (
            <div key={i.ticker} className="cartao mini">
              <span className="secundario">{t(i.nome)}</span>
              <strong>{formatarNumero(i.preco)}</strong>
              <Variacao valor={i.variacaoDia} />
            </div>
          ))}
          {geral.dados?.indicadores.map((i) => (
            <div key={i.codigo} className="cartao mini">
              <span className="secundario">{t(i.nome)}</span>
              <strong>{i.codigo === 'dolar' ? formatarReais(i.valor) : `${formatarNumero(i.valor)}%`}</strong>
              <span className="secundario">{formatarData(i.data)}</span>
            </div>
          ))}
        </div>
      </Estado>

      <div className="grade-2">
        <Cartao titulo={t('⭐ Meus favoritos')} acoes={<button onClick={() => ir('/favoritos')}>{t('Gerenciar')}</button>}>
          <Estado
            carregando={favoritos.carregando}
            erro={favoritos.erro}
            vazio={favoritos.dados?.length === 0 && t('Busque um ativo e toque na estrela para acompanhar aqui.')}
          >
            <ListaCotacoes itens={favoritos.dados ?? []} />
          </Estado>
        </Cartao>
        <div className="coluna">
          <Cartao titulo={t('📈 Maiores altas')}>
            <Estado vazio={!geral.dados?.altas.length && t('Sem dados agora.')}>
              <ListaCotacoes itens={geral.dados?.altas ?? []} />
            </Estado>
          </Cartao>
          <Cartao titulo={t('📉 Maiores baixas')}>
            <Estado vazio={!geral.dados?.baixas.length && t('Sem dados agora.')}>
              <ListaCotacoes itens={geral.dados?.baixas ?? []} />
            </Estado>
          </Cartao>
        </div>
      </div>
      <p className="secundario">
        {t('Fonte:')} {geral.dados?.fonte ?? '—'} {t('· cotações podem ter atraso de até 15 minutos.')}
      </p>
      <Aviso />
    </div>
  );
}
