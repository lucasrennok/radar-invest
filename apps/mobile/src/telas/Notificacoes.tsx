import { Pressable, RefreshControl, ScrollView, Text } from 'react-native';
import { useDados, useEstado } from '../estado';
import { cores, e } from '../tema';
import { Botao, Cartao, Estado } from '../ui';

export function Notificacoes({ abrir }: { abrir: (ticker: string) => void }) {
  const { api } = useEstado();
  const r = useDados(() => api.notificacoes(1), [api]);
  return (
    <ScrollView
      style={e.tela}
      contentContainerStyle={e.conteudo}
      refreshControl={<RefreshControl refreshing={false} onRefresh={r.recarregar} />}
    >
      <Text style={e.titulo}>✉️ Notificações</Text>
      <Botao
        titulo="Marcar todas como lidas"
        onPress={async () => {
          await api.marcarLidas();
          await r.recarregar();
        }}
      />
      <Cartao>
        <Estado carregando={r.carregando} erro={r.erro} vazio={r.dados?.itens.length === 0 && 'Nenhuma notificação.'}>
          {r.dados?.itens.map((n) => (
            <Pressable
              key={n.id}
              style={[e.item, { borderLeftWidth: 3, borderLeftColor: n.lida ? 'transparent' : cores.destaque, paddingLeft: 10 }]}
              onPress={() => n.ticker && abrir(n.ticker)}
            >
              <Text style={[e.texto, { fontWeight: '700' }]}>{n.titulo}</Text>
              <Text style={e.texto}>{n.corpo}</Text>
              <Text style={e.secundario}>{new Date(n.criadaEm).toLocaleString('pt-BR')}</Text>
            </Pressable>
          ))}
        </Estado>
      </Cartao>
    </ScrollView>
  );
}
