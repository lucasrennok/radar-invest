import { FileText } from 'lucide-react';
import { DocumentoLegal, type TipoDocumento } from '../componentes/Legal';
import { formatarData } from '@radar/shared';
import { useState } from 'react';
import { Aparencia } from '../componentes/Aparencia';
import { usePedirTexto } from '../componentes/Dialogo';
import { Campo, Cartao } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { useCarregar } from '../lib/hooks';
import { ambiente, ponte } from '../lib/ponte';
import { useT } from '../i18n';

export function Configuracoes() {
  const t = useT();
  const { api, usuario, config, salvarConfig, sair, recarregarUsuario } = useApp();
  const pedirTexto = usePedirTexto();
  const [documento, setDocumento] = useState<TipoDocumento | null>(null);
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
    }, t('Preferência salva.'));

  return (
    <div className="pagina">
      {mensagem && <p className="sucesso">{mensagem}</p>}
      {erro && <p className="erro">{erro}</p>}

      <Aparencia />

      <div className="grade-2">
        <Cartao titulo={t('Conta')}>
          <p>
            <strong>{usuario?.nome}</strong> · {usuario?.email}{' '}
            {usuario?.papel === 'admin' && <span className="etiqueta">{t('admin')}</span>}
          </p>
          <p className="secundario">
            {t('Conta criada em')} {usuario && formatarData(usuario.criadoEm)}
          </p>
          <button onClick={sair}>{ambiente === 'desktop' ? t('Sair deste computador') : t('Sair deste navegador')}</button>
        </Cartao>

        <Cartao titulo={t('Notificações')}>
          <label className="check">
            <input
              type="checkbox"
              checked={prefs.notificarDesktop !== false}
              onChange={(e) => salvarPref({ notificarDesktop: e.target.checked })}
            />{' '}
            {t('Receber no computador')}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={prefs.notificarPush !== false}
              onChange={(e) => salvarPref({ notificarPush: e.target.checked })}
            />{' '}
            {t('Receber no celular (push)')}
          </label>
          <label className="check">
            <input type="checkbox" checked={prefs.resumoDiario === true} onChange={(e) => salvarPref({ resumoDiario: e.target.checked })} />{' '}
            {t('Resumo dos favoritos no fim do pregão (dias úteis, 18h15)')}
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={config.notificacoesNativas}
              onChange={(e) => executar(() => salvarConfig({ notificacoesNativas: e.target.checked }), t('Salvo.'))}
            />{' '}
            {ambiente === 'desktop' ? t('Mostrar aviso do Windows') : t('Mostrar aviso do navegador (com a aba em segundo plano)')}
          </label>
          <button onClick={() => executar(() => ponte.testarNotificacao(), t('Notificação de teste enviada.'))}>
            {t('Testar notificação')}
          </button>
        </Cartao>

        <Cartao titulo={t('Aplicativo')}>
          {ambiente === 'desktop' && (
            <>
              <label className="check">
                <input
                  type="checkbox"
                  checked={config.minimizarNaBandeja}
                  onChange={(e) => executar(() => salvarConfig({ minimizarNaBandeja: e.target.checked }), t('Salvo.'))}
                />{' '}
                {t('Ao fechar, continuar na bandeja (para receber alertas)')}
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={config.iniciarComWindows}
                  onChange={(e) => executar(() => salvarConfig({ iniciarComWindows: e.target.checked }), t('Salvo.'))}
                />{' '}
                {t('Iniciar com o Windows')}
              </label>
            </>
          )}
          <Campo rotulo={t('Servidor da API')} dica={t('https:// obrigatório fora do localhost. Ao trocar, você precisa entrar de novo.')}>
            <div className="linha">
              <input value={servidor} onChange={(e) => setServidor(e.target.value)} />
              <button
                onClick={() =>
                  executar(async () => {
                    await sair();
                    await salvarConfig({ servidor });
                  }, t('Servidor alterado.'))
                }
              >
                {t('Salvar')}
              </button>
            </div>
          </Campo>
          <p className="secundario">
            {t('Versão')} {info.dados?.versao} {t('· dados em')} {info.dados?.pastaDados}
          </p>
        </Cartao>

        <Cartao titulo={t('Segurança')}>
          <Campo rotulo={t('Senha atual')}>
            <input type="password" value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} autoComplete="current-password" />
          </Campo>
          <Campo
            rotulo={t('Nova senha')}
            dica={t('Mínimo de 10 caracteres, com letras e números. Os outros aparelhos serão desconectados.')}
          >
            <input type="password" value={novaSenha} onChange={(e) => setNovaSenha(e.target.value)} autoComplete="new-password" />
          </Campo>
          <button
            onClick={() =>
              executar(async () => {
                await api.trocarSenha(senhaAtual, novaSenha);
                setSenhaAtual('');
                setNovaSenha('');
              }, t('Senha alterada.'))
            }
          >
            {t('Trocar senha')}
          </button>
          <h3>{t('Sessões abertas')}</h3>
          <ul className="sessoes">
            {sessoes.dados?.map((s) => (
              <li key={s.id}>
                {s.dispositivo ?? t('Aparelho')}{' '}
                <span className="secundario">
                  {t('desde')} {formatarData(s.criadoEm, true)}
                </span>
              </li>
            ))}
          </ul>
          <button
            className="perigo"
            onClick={() =>
              executar(async () => {
                await api.sairDeTodos();
                await sair();
              }, t('Todos os aparelhos foram desconectados.'))
            }
          >
            {t('Sair de todos os aparelhos')}
          </button>
        </Cartao>

        <Cartao titulo={ambiente === 'desktop' ? t('Dados deste computador') : t('Dados deste navegador')}>
          <p className="secundario">
            {t(
              'O cache guarda cotações e telas já abertas. "Restaurar o app" volta ao padrão de fábrica: sai da conta, apaga a sessão salva, as configurações locais e o cache, e reinicia. Seus dados no servidor continuam lá.',
            )}
          </p>
          <div className="linha">
            <button onClick={() => executar(() => ponte.limparCache(), t('Cache limpo.'))}>{t('Limpar cache')}</button>
            <button
              className="perigo"
              onClick={async () => {
                if (
                  !window.confirm(
                    t(
                      'Restaurar o app ao padrão? Sai da conta e apaga sessão, configurações e cache deste computador. O app vai reiniciar.',
                    ),
                  )
                )
                  return;
                await sair().catch(() => undefined); // invalida o login no servidor também
                await ponte.limparDadosDoComputador();
              }}
            >
              {t('Restaurar o app (padrão de fábrica)')}
            </button>
          </div>
        </Cartao>

        <Cartao titulo={t('Meus dados (LGPD)')}>
          <p className="secundario">
            <button type="button" className="link" onClick={() => setDocumento('privacidade')}>
              <FileText size={15} /> {t('Política de privacidade')}
            </button>{' '}
            ·{' '}
            <button type="button" className="link" onClick={() => setDocumento('termos')}>
              <FileText size={15} /> {t('Termos de uso')}
            </button>
          </p>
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
              }, t('Arquivo exportado.'))
            }
          >
            {t('Exportar meus dados (JSON)')}
          </button>
          <button
            className="perigo"
            onClick={async () => {
              const senha = await pedirTexto({
                titulo: t('Apagar meus dados'),
                mensagem: t(
                  'Apaga favoritos, carteira, alertas, notificações e preferências no servidor. A conta e o login continuam. Não tem volta: exporte antes se quiser guardar. Digite sua senha.',
                ),
                senha: true,
                confirmar: t('Apagar dados'),
                perigo: true,
              });
              if (senha)
                void executar(async () => {
                  await api.apagarMeusDados(senha);
                  await recarregarUsuario();
                }, t('Seus dados foram apagados. A conta continua ativa.'));
            }}
          >
            {t('Apagar meus dados (manter conta)')}
          </button>
          <button
            className="perigo"
            onClick={async () => {
              const senha = await pedirTexto({
                titulo: t('Excluir conta'),
                mensagem: t('Isto apaga sua conta e todos os dados no servidor, sem volta. Digite sua senha para confirmar.'),
                senha: true,
                confirmar: t('Excluir para sempre'),
                perigo: true,
              });
              if (senha)
                void executar(async () => {
                  await api.excluirConta(senha);
                  await sair();
                }, t('Conta excluída.'));
            }}
          >
            {t('Excluir minha conta')}
          </button>
        </Cartao>
      </div>
      {documento && <DocumentoLegal tipo={documento} fechar={() => setDocumento(null)} />}
    </div>
  );
}
