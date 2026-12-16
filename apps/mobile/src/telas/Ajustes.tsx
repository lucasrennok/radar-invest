import { useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { useEstado } from '../estado';
import { registrarPush } from '../push';
import { cores, e } from '../tema';
import { Botao, Cartao, Entrada } from '../ui';

export function Ajustes() {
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
      <Text style={e.titulo}>⚙️ Ajustes</Text>
      {msg && <Text style={e.secundario}>{msg}</Text>}
      <Cartao titulo="Conta">
        <Text style={e.texto}>{usuario?.nome}</Text>
        <Text style={e.secundario}>{usuario?.email}</Text>
        <Botao titulo="Sair deste celular" onPress={sair} />
      </Cartao>
      <Cartao titulo="Notificações">
        <View style={e.linha}>
          <Text style={e.texto}>Receber no celular</Text>
          <Switch
            value={prefs.notificarPush !== false}
            trackColor={{ true: cores.destaque, false: cores.fundo3 }}
            onValueChange={(v) =>
              executar(async () => {
                await api.salvarPreferencias({ notificarPush: v });
                await recarregarUsuario();
              }, 'Salvo.')
            }
          />
        </View>
        <View style={e.linha}>
          <Text style={e.texto}>Receber no computador</Text>
          <Switch
            value={prefs.notificarDesktop !== false}
            trackColor={{ true: cores.destaque, false: cores.fundo3 }}
            onValueChange={(v) =>
              executar(async () => {
                await api.salvarPreferencias({ notificarDesktop: v });
                await recarregarUsuario();
              }, 'Salvo.')
            }
          />
        </View>
        <View style={e.linha}>
          <Text style={[e.texto, { flex: 1 }]}>Resumo dos favoritos às 18h15</Text>
          <Switch
            value={prefs.resumoDiario === true}
            trackColor={{ true: cores.destaque, false: cores.fundo3 }}
            onValueChange={(v) =>
              executar(async () => {
                await api.salvarPreferencias({ resumoDiario: v });
                await recarregarUsuario();
              }, 'Salvo.')
            }
          />
        </View>
        <Botao
          titulo="Ativar notificações neste celular"
          onPress={() =>
            executar(async () => {
              if (!(await registrarPush(api)))
                throw new Error('Permissão negada ou push indisponível (emulador ou projeto EAS sem configurar).');
            }, 'Celular registrado para receber alertas.')
          }
        />
      </Cartao>
      <Cartao titulo="Servidor">
        <Entrada rotulo="Endereço da API" value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" />
        <Botao titulo="Salvar servidor" onPress={() => executar(() => trocarServidor(url), 'Servidor alterado. Entre de novo.')} />
      </Cartao>
      <Cartao titulo="🔒 Segurança e dados">
        <Botao
          titulo="Sair de todos os aparelhos"
          onPress={() =>
            executar(async () => {
              await api.sairDeTodos();
              await sair();
            }, 'Todos os aparelhos foram desconectados.')
          }
        />
        <Botao
          titulo="Restaurar o app (padrão de fábrica)"
          onPress={() =>
            Alert.alert(
              'Restaurar o app?',
              'Sai da conta e apaga a sessão e o servidor salvos neste celular. Seus dados no servidor continuam.',
              [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Apagar', style: 'destructive', onPress: () => void apagarDadosLocais() },
              ],
            )
          }
        />
        <Entrada rotulo="Senha (para apagar dados ou excluir a conta)" value={senha} onChangeText={setSenha} secureTextEntry />
        <Botao
          titulo="Apagar meus dados (manter conta)"
          tipo="perigo"
          desativado={!senha}
          onPress={() =>
            Alert.alert(
              'Apagar seus dados?',
              'Apaga favoritos, carteira, alertas, notificações e preferências. A conta continua. Não tem volta.',
              [
                { text: 'Cancelar', style: 'cancel' },
                {
                  text: 'Apagar',
                  style: 'destructive',
                  onPress: () =>
                    void executar(async () => {
                      await api.apagarMeusDados(senha);
                      setSenha('');
                      await recarregarUsuario();
                    }, 'Dados apagados. A conta continua ativa.'),
                },
              ],
            )
          }
        />
        <Botao
          titulo="Excluir minha conta"
          tipo="perigo"
          desativado={!senha}
          onPress={() =>
            Alert.alert('Excluir conta?', 'Apaga sua conta e todos os dados no servidor, sem volta.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Excluir',
                style: 'destructive',
                onPress: () =>
                  void executar(async () => {
                    await api.excluirConta(senha);
                    await sair();
                  }, 'Conta excluída.'),
              },
            ])
          }
        />
      </Cartao>
    </ScrollView>
  );
}
