import { Cartao, Estado } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { useCarregar } from '../lib/hooks';
import { ir } from '../lib/rota';

export function Notificacoes({ aoLer }: { aoLer: () => void }) {
  const { api } = useApp();
  const r = useCarregar(() => api.notificacoes(1), [api]);

  async function marcarTodas() {
    await api.marcarLidas();
    aoLer();
    await r.recarregar(true);
  }

  return (
    <div className="pagina">
      <div className="topo">
        <h1>🔔 Notificações</h1>
        <button onClick={marcarTodas}>Marcar todas como lidas</button>
      </div>
      <Cartao>
        <Estado
          carregando={r.carregando}
          erro={r.erro}
          vazio={r.dados?.itens.length === 0 && 'Nenhuma notificação. Crie alertas para ser avisado de quedas e altas.'}
        >
          <ul className="lista-notificacoes">
            {r.dados?.itens.map((n) => (
              <li key={n.id} className={n.lida ? 'lida' : ''} onClick={() => n.ticker && ir(`/ativo/${n.ticker}`)}>
                <strong>{n.titulo}</strong>
                <p>{n.corpo}</p>
                <small className="secundario">{new Date(n.criadaEm).toLocaleString('pt-BR')}</small>
              </li>
            ))}
          </ul>
        </Estado>
      </Cartao>
    </div>
  );
}
