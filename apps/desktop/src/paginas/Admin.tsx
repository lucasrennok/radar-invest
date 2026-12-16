import { formatarData } from '@radar/shared';
import { useState } from 'react';
import { Cartao, Estado } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { useCarregar } from '../lib/hooks';
import { useT } from '../i18n';

interface UsuarioAdmin {
  id: string;
  nome: string;
  email: string;
  papel: 'admin' | 'usuario';
  desativado: boolean;
  criadoEm: string;
}

/** Painel do administrador: números gerais e contas (ativar/desativar, promover). */
export function Admin() {
  const t = useT();
  const { api, usuario } = useApp();
  const [erro, setErro] = useState<string | null>(null);
  const stats = useCarregar(() => api.admin.estatisticas(), [api], 30_000);
  const usuarios = useCarregar(() => api.admin.usuarios() as Promise<UsuarioAdmin[]>, [api]);

  async function alterar(id: string, dados: { desativado?: boolean; papel?: 'admin' | 'usuario' }) {
    setErro(null);
    try {
      await api.admin.alterarUsuario(id, dados);
      await usuarios.recarregar(true);
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  return (
    <div className="pagina">
      <div className="topo">
        <h1>{t('🛡️ Administração')}</h1>
        <button
          onClick={() =>
            api.admin.limparCache().then(
              () => setErro(null),
              (e: Error) => setErro(e.message),
            )
          }
        >
          {t('Limpar cache de mercado da API')}
        </button>
      </div>
      {erro && <p className="erro">{erro}</p>}
      <Estado carregando={stats.carregando} erro={stats.erro}>
        <div className="admin-grade">
          {stats.dados &&
            (
              [
                [t('Usuários'), stats.dados.usuarios],
                [t('Favoritos'), stats.dados.favoritos],
                [t('Alertas ativos'), stats.dados.alertasAtivos],
                [t('Eventos (24h)'), stats.dados.eventos24h],
                [t('Conectados agora'), stats.dados.conexoesTempoReal],
              ] as const
            ).map(([nome, valor]) => (
              <div key={nome} className="cartao mini">
                <span className="secundario">{nome}</span>
                <strong>{valor}</strong>
              </div>
            ))}
        </div>
      </Estado>
      <Cartao titulo={t('Contas')}>
        <Estado carregando={usuarios.carregando} erro={usuarios.erro}>
          <table className="tabela">
            <thead>
              <tr>
                <th>{t('Nome')}</th>
                <th>{t('E-mail')}</th>
                <th>{t('Papel')}</th>
                <th>{t('Desde')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {usuarios.dados?.map((u) => (
                <tr key={u.id} className={u.desativado ? 'apagado' : ''}>
                  <td>{u.nome}</td>
                  <td>{u.email}</td>
                  <td>{u.papel}</td>
                  <td className="secundario">{formatarData(u.criadoEm)}</td>
                  <td className="num">
                    {u.id !== usuario?.id && (
                      <>
                        <button className="link" onClick={() => alterar(u.id, { papel: u.papel === 'admin' ? 'usuario' : 'admin' })}>
                          {u.papel === 'admin' ? t('Tirar admin') : t('Tornar admin')}
                        </button>
                        <button className="link perigo" onClick={() => alterar(u.id, { desativado: !u.desativado })}>
                          {u.desativado ? t('Reativar') : t('Desativar')}
                        </button>
                      </>
                    )}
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
