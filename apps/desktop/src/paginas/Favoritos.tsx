import { BellPlus, Trash2 } from 'lucide-react';
import { formatarReais, type Favorito } from '@radar/shared';
import { useState } from 'react';
import { BuscaAtivo } from '../componentes/BuscaAtivo';
import { usePedirTexto } from '../componentes/Dialogo';
import { Cartao, Estado, Variacao } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { useCarregar } from '../lib/hooks';
import { ir } from '../lib/rota';
import { useT } from '../i18n';

const nomeTipo: Record<Favorito['tipo'], string> = { acao: 'Ação', fii: 'FII', etf: 'ETF', bdr: 'BDR', indice: 'Índice' };

export function Favoritos() {
  const t = useT();
  const { api } = useApp();
  const [filtro, setFiltro] = useState<'todos' | 'acao' | 'fii'>('todos');
  const [erro, setErro] = useState<string | null>(null);
  const pedirTexto = usePedirTexto();
  const lista = useCarregar(
    async () => {
      const favs = await api.favoritos();
      const cotacoes = favs.length ? await api.cotacoes(favs.map((f) => f.ticker).slice(0, 50)).catch(() => []) : [];
      const porTicker = new Map(cotacoes.map((c) => [c.ticker, c]));
      return favs.map((f) => ({ ...f, cotacao: porTicker.get(f.ticker) }));
    },
    [api],
    60_000,
  );

  async function adicionar(ticker: string) {
    setErro(null);
    try {
      await api.adicionarFavorito({ ticker, tipo: /11$/.test(ticker) ? 'fii' : 'acao' });
      await lista.recarregar(true);
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  async function editarNota(f: Favorito) {
    const nota = await pedirTexto({
      titulo: t('Nota para {ticker}', { ticker: f.ticker }),
      mensagem: t('Fica cifrada no servidor. Deixe vazio para apagar.'),
      valor: f.nota ?? '',
      confirmar: t('Salvar'),
    });
    if (nota === null) return;
    await api.atualizarNotaFavorito(f.id, nota.trim() || null);
    await lista.recarregar(true);
  }

  const itens = (lista.dados ?? []).filter((f) => filtro === 'todos' || (filtro === 'fii' ? f.tipo === 'fii' : f.tipo !== 'fii'));

  return (
    <div className="pagina">
      <div className="topo">
        <BuscaAtivo aoEscolher={adicionar} placeholder={t('Adicionar ação ou FII…')} />
      </div>
      {erro && <p className="erro">{erro}</p>}
      <Cartao
        acoes={(['todos', 'acao', 'fii'] as const).map((f) => (
          <button key={f} className={filtro === f ? 'ativo' : ''} onClick={() => setFiltro(f)}>
            {f === 'todos' ? t('Todos') : f === 'acao' ? t('Ações') : 'FIIs'}
          </button>
        ))}
        titulo={`${itens.length} ativo(s)`}
      >
        <Estado carregando={lista.carregando} erro={lista.erro} vazio={itens.length === 0 && t('Nada por aqui ainda. Use a busca acima.')}>
          <table className="tabela">
            <thead>
              <tr>
                <th>{t('Ativo')}</th>
                <th className="num">{t('Preço')}</th>
                <th className="num">{t('Dia')}</th>
                <th>{t('Nota')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {itens.map((f) => (
                <tr key={f.id}>
                  <td className="clicavel" onClick={() => ir(`/ativo/${f.ticker}`)}>
                    <strong>{f.ticker}</strong> <span className="etiqueta">{t(nomeTipo[f.tipo])}</span>
                  </td>
                  <td className="num">{formatarReais(f.cotacao?.preco)}</td>
                  <td className="num">
                    <Variacao valor={f.cotacao?.variacaoDia} />
                  </td>
                  <td className="secundario clicavel" onClick={() => editarNota(f)}>
                    {f.nota ?? '+ nota'}
                  </td>
                  <td className="num">
                    <button
                      className="link"
                      onClick={() => ir(`/alertas?ticker=${f.ticker}`)}
                      title={t('Criar alerta')}
                      aria-label={t('Criar alerta')}
                    >
                      <BellPlus size={17} />
                    </button>
                    <button
                      className="link perigo"
                      title={t('Remover')}
                      onClick={async () => {
                        await api.removerFavorito(f.id);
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
