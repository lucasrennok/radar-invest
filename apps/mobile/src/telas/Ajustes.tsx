import { useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { useEstado } from '../estado';
import { registrarPush } from '../push';
import { useTema } from '../tema';
import { Botao, Cartao, Entrada } from '../ui';
import { useAparencia } from '../aparencia';
import { useT } from '../i18n';
import { AparenciaCartao } from './AparenciaCartao';
import { abrirDocumentoLegal } from '../legal';

export function Ajustes() {
  const t = useT();
  const aparencia = useAparencia();
  const { cores, e } = useTema();
  const { api, usuario, servidor, sair, recarregarUsuario, trocarServidor, apagarDadosLocais } = useEstado();
  const [url, setUrl] = useState(servidor);
  const [senha, setSenha] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const prefs = usuario?.preferencias ?? {};

  const executar = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn();
      setMsg(ok);
    } catch (err) {
      setMsg((err as Error).message);
    }
  };

  return (
    <ScrollView style={e.tela} contentContainerStyle={e.conteudo} keyboardShouldPersistTaps="handled">
      <Text style={e.titulo}>{t('⚙️ Ajustes')}</Text>
      {msg && <Text style={e.secundario}>{msg}</Text>}
      <AparenciaCartao />
      <Cartao titulo={t('Conta')}>
        <Text style={e.texto}>{usuario?.nome}</Text>
        <Text style={e.secundario}>{usuario?.email}</Text>
        <Botao titulo={t('Sair deste celular')} onPress={sair} />
      </Cartao>
      <Cartao titulo={t('Notificações')}>
        <View style={e.linha}>
          <Text style={e.texto}>{t('Receber no celular')}</Text>
          <Switch
            value={prefs.notificarPush !== false}
            trackColor={{ true: cores.destaque, false: cores.fundo3 }}
            onValueChange={(v) =>
              executar(async () => {
                await api.salvarPreferencias({ notificarPush: v });
                await recarregarUsuario();
              }, t('Salvo.'))
            }
          />
        </View>
        <View style={e.linha}>
          <Text style={e.texto}>{t('Receber no computador')}</Text>
          <Switch
            value={prefs.notificarDesktop !== false}
            trackColor={{ true: cores.destaque, false: cores.fundo3 }}
            onValueChange={(v) =>
              executar(async () => {
                await api.salvarPreferencias({ notificarDesktop: v });
                await recarregarUsuario();
              }, t('Salvo.'))
            }
          />
        </View>
        <View style={e.linha}>
          <Text style={[e.texto, { flex: 1 }]}>{t('Resumo dos favoritos às 18h15')}</Text>
          <Switch
            value={prefs.resumoDiario === true}
            trackColor={{ true: cores.destaque, false: cores.fundo3 }}
            onValueChange={(v) =>
              executar(async () => {
                await api.salvarPreferencias({ resumoDiario: v });
                await recarregarUsuario();
              }, t('Salvo.'))
            }
          />
        </View>
        <Botao
          titulo={t('Ativar notificações neste celular')}
          onPress={() =>
            executar(async () => {
              if (!(await registrarPush(api)))
                throw new Error(t('Permissão negada ou push indisponível (emulador ou projeto EAS sem configurar).'));
            }, t('Celular registrado para receber alertas.'))
          }
        />
      </Cartao>
      <Cartao titulo={t('Servidor')}>
        <Entrada rotulo={t('Endereço da API')} value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" />
        <Botao titulo={t('Salvar servidor')} onPress={() => executar(() => trocarServidor(url), t('Servidor alterado. Entre de novo.'))} />
      </Cartao>
      <Cartao titulo={t('🔒 Segurança e dados')}>
        <Botao
          titulo={t('Sair de todos os aparelhos')}
          onPress={() =>
            executar(async () => {
              await api.sairDeTodos();
              await sair();
            }, t('Todos os aparelhos foram desconectados.'))
          }
        />
        <Botao
          titulo={t('Restaurar o app (padrão de fábrica)')}
          onPress={() =>
            Alert.alert(
              t('Restaurar o app?'),
              t('Sai da conta e apaga a sessão e o servidor salvos neste celular. Seus dados no servidor continuam.'),
              [
                { text: t('Cancelar'), style: 'cancel' },
                { text: t('Apagar'), style: 'destructive', onPress: () => void apagarDadosLocais().then(() => aparencia.apagar()) },
              ],
            )
          }
        />
        <Entrada rotulo={t('Senha (para apagar dados ou excluir a conta)')} value={senha} onChangeText={setSenha} secureTextEntry />
        <Botao
          titulo={t('Apagar meus dados (manter conta)')}
          tipo="perigo"
          desativado={!senha}
          onPress={() =>
            Alert.alert(
              t('Apagar seus dados?'),
              t('Apaga favoritos, carteira, alertas, notificações e preferências. A conta continua. Não tem volta.'),
              [
                { text: t('Cancelar'), style: 'cancel' },
                {
                  text: t('Apagar'),
                  style: 'destructive',
                  onPress: () =>
                    void executar(async () => {
                      await api.apagarMeusDados(senha);
                      setSenha('');
                      await recarregarUsuario();
                    }, t('Dados apagados. A conta continua ativa.')),
                },
              ],
            )
          }
        />
        <Botao
          titulo={t('Excluir minha conta')}
          tipo="perigo"
          desativado={!senha}
          onPress={() =>
            Alert.alert(t('Excluir conta?'), t('Apaga sua conta e todos os dados no servidor, sem volta.'), [
              { text: t('Cancelar'), style: 'cancel' },
              {
                text: t('Excluir'),
                style: 'destructive',
                onPress: () =>
                  void executar(async () => {
                    await api.excluirConta(senha);
                    await sair();
                  }, t('Conta excluída.')),
              },
            ])
          }
        />
        <View style={[e.linha, { justifyContent: 'center', gap: 16 }]}>
          <Text style={{ color: cores.destaque }} onPress={() => abrirDocumentoLegal('termos', aparencia.idioma)}>
            {t('Termos de uso')}
          </Text>
          <Text style={{ color: cores.destaque }} onPress={() => abrirDocumentoLegal('privacidade', aparencia.idioma)}>
            {t('Política de privacidade')}
          </Text>
        </View>
      </Cartao>
    </ScrollView>
  );
}
