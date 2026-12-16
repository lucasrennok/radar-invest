import { formatarData } from '@radar/shared';
import { Pressable, RefreshControl, ScrollView, Text } from 'react-native';
import { useDados, useEstado } from '../estado';
import { useTema } from '../tema';
import { Botao, Cartao, Estado } from '../ui';
import { useT } from '../i18n';

export function Notificacoes({ abrir }: { abrir: (ticker: string) => void }) {
  const t = useT();
  const { cores, e } = useTema();
  const { api } = useEstado();
  const r = useDados(() => api.notificacoes(1), [api]);
  return (
    <ScrollView
      style={e.tela}
      contentContainerStyle={e.conteudo}
      refreshControl={<RefreshControl refreshing={false} onRefresh={r.recarregar} />}
    >
      <Text style={e.titulo}>{t('✉️ Notificações')}</Text>
      <Botao
        titulo={t('Marcar todas como lidas')}
        onPress={async () => {
          await api.marcarLidas();
          await r.recarregar();
        }}
      />
      <Cartao>
        <Estado carregando={r.carregando} erro={r.erro} vazio={r.dados?.itens.length === 0 && t('Nenhuma notificação.')}>
          {r.dados?.itens.map((n) => (
            <Pressable
              key={n.id}
              style={[e.item, { borderLeftWidth: 3, borderLeftColor: n.lida ? 'transparent' : cores.destaque, paddingLeft: 10 }]}
              onPress={() => n.ticker && abrir(n.ticker)}
            >
              <Text style={[e.texto, { fontWeight: '700' }]}>{n.titulo}</Text>
              <Text style={e.texto}>{n.corpo}</Text>
              <Text style={e.secundario}>{formatarData(n.criadaEm, true)}</Text>
            </Pressable>
          ))}
        </Estado>
      </Cartao>
    </ScrollView>
  );
}
