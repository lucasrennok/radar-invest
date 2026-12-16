import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ProvedorAparencia } from './src/aparencia';
import { useT } from './src/i18n';
import { ProvedorEstado, useEstado } from './src/estado';
import { useTema } from './src/tema';
import { Ajustes } from './src/telas/Ajustes';
import { Alertas } from './src/telas/Alertas';
import { Ativo } from './src/telas/Ativo';
import { Calculadora } from './src/telas/Calculadora';
import { Entrar } from './src/telas/Entrar';
import { Inicio } from './src/telas/Inicio';
import { Notificacoes } from './src/telas/Notificacoes';

type Aba = 'inicio' | 'alertas' | 'notificacoes' | 'calculadora' | 'ajustes';
const ABAS: [Aba, string, string][] = [
  ['inicio', '🏠', 'Início'],
  ['alertas', '🔔', 'Alertas'],
  ['notificacoes', '✉️', 'Avisos'],
  ['calculadora', '🧮', 'Calcular'],
  ['ajustes', '⚙️', 'Ajustes'],
];

function Conteudo() {
  const t = useT();
  const { cores, e } = useTema();
  const { usuario, carregando } = useEstado();
  const [aba, setAba] = useState<Aba>('inicio');
  const [ativo, setAtivo] = useState<string | null>(null);

  // Tocar na notificação abre o ativo
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const ticker = r.notification.request.content.data?.ticker;
      if (typeof ticker === 'string') setAtivo(ticker);
      else setAba('notificacoes');
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (ativo) {
        setAtivo(null);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [ativo]);

  if (carregando) return <ActivityIndicator style={{ flex: 1 }} color={cores.destaque} />;
  if (!usuario) return <Entrar />;

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {ativo ? (
          <Ativo ticker={ativo} voltar={() => setAtivo(null)} />
        ) : aba === 'inicio' ? (
          <Inicio abrir={setAtivo} />
        ) : aba === 'alertas' ? (
          <Alertas />
        ) : aba === 'notificacoes' ? (
          <Notificacoes abrir={setAtivo} />
        ) : aba === 'calculadora' ? (
          <Calculadora />
        ) : (
          <Ajustes />
        )}
      </View>
      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: cores.linha, backgroundColor: cores.fundo2 }}>
        {ABAS.map(([id, icone, nome]) => (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected: aba === id }}
            onPress={() => {
              setAtivo(null);
              setAba(id);
            }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}
          >
            <Text style={{ fontSize: 20 }}>{icone}</Text>
            <Text style={[e.secundario, { fontSize: 11 }, aba === id && !ativo && { color: cores.destaque }]}>{t(nome)}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Moldura() {
  const { cores, escuro } = useTema();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: cores.fundo }}>
      <StatusBar style={escuro ? 'light' : 'dark'} />
      <ProvedorEstado>
        <Conteudo />
      </ProvedorEstado>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ProvedorAparencia>
        <Moldura />
      </ProvedorAparencia>
    </SafeAreaProvider>
  );
}
