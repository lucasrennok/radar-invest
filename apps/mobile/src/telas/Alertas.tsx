import { formatarPercentual, formatarReais, type CondicaoAlerta } from '@radar/shared';
import { Pressable, RefreshControl, ScrollView, Switch, Text, View } from 'react-native';
import { useDados, useEstado } from '../estado';
import { useTema } from '../tema';
import { Cartao, Estado } from '../ui';
import { useT } from '../i18n';

const nome: Record<CondicaoAlerta, string> = {
  preco_acima: 'acima de',
  preco_abaixo: 'abaixo de',
  variacao_dia_acima: 'sobe no dia mais de',
  variacao_dia_abaixo: 'cai no dia mais de',
};

export function Alertas() {
  const t = useT();
  const { cores, e } = useTema();
  const { api } = useEstado();
  const lista = useDados(() => api.alertas(), [api]);
  return (
    <ScrollView
      style={e.tela}
      contentContainerStyle={e.conteudo}
      refreshControl={<RefreshControl refreshing={false} onRefresh={lista.recarregar} />}
    >
      <Text style={e.titulo}>{t('🔔 Alertas')}</Text>
      <Text style={e.secundario}>{t('Crie alertas na tela do ativo. Eles chegam aqui e no computador, porque é a mesma conta.')}</Text>
      <Cartao>
        <Estado carregando={lista.carregando} erro={lista.erro} vazio={lista.dados?.length === 0 && t('Nenhum alerta ainda.')}>
          {lista.dados?.map((a) => (
            <View key={a.id} style={[e.linha, e.item, !a.ativo && { opacity: 0.5 }]}>
              <View style={{ flex: 1 }}>
                <Text style={[e.texto, { fontWeight: '700' }]}>{a.ticker}</Text>
                <Text style={e.secundario}>
                  {t(nome[a.condicao])}{' '}
                  {a.condicao.startsWith('preco')
                    ? formatarReais(a.valor)
                    : formatarPercentual(Math.abs(a.valor), 1, true).replace('+', '')}
                  {a.repetir ? ' · repete' : ''}
                </Text>
              </View>
              <Switch
                value={a.ativo}
                onValueChange={async (v) => {
                  await api.atualizarAlerta(a.id, { ativo: v });
                  await lista.recarregar();
                }}
                trackColor={{ true: cores.destaque, false: cores.fundo3 }}
              />
              <Pressable
                hitSlop={10}
                accessibilityLabel="Apagar alerta"
                onPress={async () => {
                  await api.removerAlerta(a.id);
                  await lista.recarregar();
                }}
              >
                <Text style={{ color: cores.baixa, fontSize: 18, paddingLeft: 8 }}>✕</Text>
              </Pressable>
            </View>
          ))}
        </Estado>
      </Cartao>
    </ScrollView>
  );
}
