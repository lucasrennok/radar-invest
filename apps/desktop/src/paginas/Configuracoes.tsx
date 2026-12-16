import { useState } from 'react';
import { usePedirTexto } from '../componentes/Dialogo';
import { Campo, Cartao } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { useCarregar } from '../lib/hooks';
import { ponte } from '../lib/ponte';

export function Configuracoes() {
  const { api, usuario, config, salvarConfig, sair, recarregarUsuario } = useApp();
  const pedirTexto = usePedirTexto();
  const info = useCarregar(() => ponte.info(), []);
  const sessoes = useCarregar(() => api.sessoes(), [api]);
  const [servidor, setServidor] = useState(config.servidor);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');

  const executar = async (fn: () => Promise<unknown>, ok: string) => {
    setErro(null);
    setMensagem(null);
    try {
      await fn();
      setMensagem(ok);
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const prefs = usuario?.preferencias ?? {};
  const salvarPref = (p: Record<string, boolean | string>) =>
    executar(async () => {
      await api.salvarPreferencias(p);
      await recarregarUsuario();
    }, 'Preferência salva.');

  return (
    <div className="pagina">
      <h1>⚙️ Configurações</h1>
      {mensagem && <p className="sucesso">{mensagem}</p>}
      {erro && <p className="erro">{erro}</p>}

      <div className="grade-2">
        <Cartao titulo="Conta">
          <p>
            <strong>{usuario?.nome}</strong> · {usuario?.email} {usuario?.papel === 'admin' && <span className="etiqueta">admin</span>}
          </p>
          <p className="secundario">Conta criada em {usuario && new Date(usuario.criadoEm).toLocaleDateString('pt-BR')}</p>
          <button onClick={sair}>Sair deste computador</button>
        </Cartao>

        <Cartao titulo="Notificações">
          <label className="check">
            <input
              type="checkbox"
              checked={prefs.notificarDesktop !== false}
              onChange={(e) => salvarPref({ notificarDesktop: e.target.checked })}
            />{' '}
            Receber no computador
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={prefs.notificarPush !== false}
              onChange={(e) => salvarPref({ notificarPush: e.target.checked })}
            />{' '}
            Receber no celular (push)
          </label>
          <label className="check">
            <input type="checkbox" checked={prefs.resumoDiario === true} onChange={(e) => salvarPref({ resumoDiario: e.target.checked })} />{' '}
            Resumo dos favoritos no fim do pregão (dias úteis, 18h15)
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={config.notificacoesNativas}
              onChange={(e) => executar(() => salvarConfig({ notificacoesNativas: e.target.checked }), 'Salvo.')}
            />{' '}
            Mostrar aviso do Windows
          </label>
          <button onClick={() => executar(() => ponte.testarNotificacao(), 'Notificação de teste enviada.')}>Testar notificação</button>
        </Cartao>

        <Cartao titulo="Aplicativo">
          <label className="check">
            <input
              type="checkbox"
              checked={config.minimizarNaBandeja}
              onChange={(e) => executar(() => salvarConfig({ minimizarNaBandeja: e.target.checked }), 'Salvo.')}
            />{' '}
            Ao fechar, continuar na bandeja (para receber alertas)
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={config.iniciarComWindows}
              onChange={(e) => executar(() => salvarConfig({ iniciarComWindows: e.target.checked }), 'Salvo.')}
            />{' '}
            Iniciar com o Windows
          </label>
          <Campo rotulo="Servidor da API" dica="https:// obrigatório fora do localhost. Ao trocar, você precisa entrar de novo.">
            <div className="linha">
              <input value={servidor} onChange={(e) => setServidor(e.target.value)} />
              <button
                onClick={() =>
                  executar(async () => {
                    await sair();
                    await salvarConfig({ servidor });
                  }, 'Servidor alterado.')
                }
              >
                Salvar
              </button>
            </div>
          </Campo>
          <p className="secundario">
            Versão {info.dados?.versao} · dados em {info.dados?.pastaDados}
          </p>
        </Cartao>

        <Cartao titulo="🔒 Segurança">
          <Campo rotulo="Senha atual">
            <input type="password" value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} autoComplete="current-password" />
          </Campo>
          <Campo rotulo="Nova senha" dica="Mínimo de 10 caracteres, com letras e números. Os outros aparelhos serão desconectados.">
            <input type="password" value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} autoComplete="new-password" />
          </Campo>
          <button
            onClick={() =>
              executar(async () => {
                await api.trocarSenha(senhaAtual, novaSenha);
                setSenhaAtual('');
                setNovaSenha('');
              }, 'Senha alterada.')
            }
          >
            Trocar senha
          </button>
          <h3>Sessões abertas</h3>
          <ul className="sessoes">
            {sessoes.dados?.map((s) => (
              <li key={s.id}>
                {s.dispositivo ?? 'Aparelho'} <span className="secundario">desde {new Date(s.criadoEm).toLocaleString('pt-BR')}</span>
              </li>
            ))}
          </ul>
          <button
            className="perigo"
            onClick={() =>
              executar(async () => {
                await api.sairDeTodos();
                await sair();
              }, 'Todos os aparelhos foram desconectados.')
            }
          >
            Sair de todos os aparelhos
          </button>
        </Cartao>

        <Cartao titulo="🧹 Dados deste computador">
          <p className="secundario">
            O cache guarda cotações e telas já abertas. "Restaurar o app" volta ao padrão de fábrica: sai da conta, apaga a sessão salva, as
            configurações locais e o cache, e reinicia. Seus dados no servidor continuam lá.
          </p>
          <div className="linha">
            <button onClick={() => executar(() => ponte.limparCache(), 'Cache limpo.')}>Limpar cache</button>
            <button
              className="perigo"
              onClick={async () => {
                if (
                  !window.confirm(
                    'Restaurar o app ao padrão? Sai da conta e apaga sessão, configurações e cache deste computador. O app vai reiniciar.',
                  )
                )
                  return;
                await sair().catch(() => undefined); // invalida o login no servidor também
                await ponte.limparDadosDoComputador();
              }}
            >
              Restaurar o app (padrão de fábrica)
            </button>
          </div>
        </Cartao>

        <Cartao titulo="📦 Meus dados (LGPD)">
          <button
            onClick={() =>
              executar(async () => {
                const dados = await api.exportarDados();
                const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = 'radar-invest-meus-dados.json';
                a.click();
                URL.revokeObjectURL(url);
              }, 'Arquivo exportado.')
            }
          >
            Exportar meus dados (JSON)
          </button>
          <button
            className="perigo"
            onClick={async () => {
              const senha = await pedirTexto({
                titulo: 'Apagar meus dados',
                mensagem:
                  'Apaga favoritos, carteira, alertas, notificações e preferências no servidor. A conta e o login continuam. Não tem volta: exporte antes se quiser guardar. Digite sua senha.',
                senha: true,
                confirmar: 'Apagar dados',
                perigo: true,
              });
              if (senha)
                void executar(async () => {
                  await api.apagarMeusDados(senha);
                  await recarregarUsuario();
                }, 'Seus dados foram apagados. A conta continua ativa.');
            }}
          >
            Apagar meus dados (manter conta)
          </button>
          <button
            className="perigo"
            onClick={async () => {
              const senha = await pedirTexto({
                titulo: 'Excluir conta',
                mensagem: 'Isto apaga sua conta e todos os dados no servidor, sem volta. Digite sua senha para confirmar.',
                senha: true,
                confirmar: 'Excluir para sempre',
                perigo: true,
              });
              if (senha)
                void executar(async () => {
                  await api.excluirConta(senha);
                  await sair();
                }, 'Conta excluída.');
            }}
          >
            Excluir minha conta
          </button>
        </Cartao>
      </div>
    </div>
  );
}
