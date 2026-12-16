import { formatarNumero, formatarPercentual, formatarReais, type Cotacao } from '@radar/shared';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useDados, useEstado } from '../estado';
import { useTema } from '../tema';
import { Cartao, Entrada, Estado, Variacao } from '../ui';
import { useT } from '../i18n';

function Linha({ c, abrir }: { c: Cotacao; abrir: (t: string) => void }) {
  const { e } = useTema();
  return (
    <Pressable onPress={() => abrir(c.ticker)} style={[e.linha, e.item]}>
      <View style={{ flex: 1 }}>
        <Text style={[e.texto, { fontWeight: '700' }]}>{c.ticker}</Text>
        <Text style={e.secundario} numberOfLines={1}>
          {c.nome}
        </Text>
      </View>
      <Text style={e.texto}>{formatarReais(c.preco)}</Text>
      <View style={{ width: 70, alignItems: 'flex-end' }}>
        <Variacao valor={c.variacaoDia} />
      </View>
    </Pressable>
  );
}

export function Inicio({ abrir }: { abrir: (ticker: string) => void }) {
  const t = useT();
  const { e } = useTema();
  const { api, usuario } = useEstado();
  const [busca, setBusca] = useState('');
  const geral = useDados(() => api.visaoGeral(), [api]);
  const favoritos = useDados(async () => {
    const f = await api.favoritos();
    return f.length ? api.cotacoes(f.map((x) => x.ticker).slice(0, 50)) : [];
  }, [api]);
  const carteira = useDados(() => api.carteira(), [api]);
  const atualizar = () => void Promise.all([geral.recarregar(), favoritos.recarregar(), carteira.recarregar()]);

  return (
    <ScrollView
      style={e.tela}
      contentContainerStyle={e.conteudo}
      refreshControl={<RefreshControl refreshing={false} onRefresh={atualizar} />}
    >
      <Text style={e.titulo}>
        {t('Olá,')} {usuario?.nome.split(' ')[0]} 👋
      </Text>
      <Entrada
        rotulo={t('Buscar ativo')}
        placeholder="PETR4, HGLG11…"
        value={busca}
        onChangeText={setBusca}
        autoCapitalize="characters"
        returnKeyType="search"
        onSubmitEditing={() => busca.trim() && abrir(busca.trim().toUpperCase())}
      />
      <Estado carregando={geral.carregando} erro={geral.erro}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {geral.dados?.indices.map((i) => (
            <View key={i.ticker} style={[e.cartao, { flexBasis: '47%', flexGrow: 1, gap: 2 }]}>
              <Text style={e.secundario}>{t(i.nome)}</Text>
              <Text style={[e.texto, { fontWeight: '700', fontSize: 18 }]}>{formatarNumero(i.preco)}</Text>
              <Variacao valor={i.variacaoDia} />
            </View>
          ))}
          {geral.dados?.indicadores.map((i) => (
            <View key={i.codigo} style={[e.cartao, { flexBasis: '47%', flexGrow: 1, gap: 2 }]}>
              <Text style={e.secundario}>{t(i.nome)}</Text>
              <Text style={[e.texto, { fontWeight: '700', fontSize: 18 }]}>
                {i.codigo === 'dolar' ? formatarReais(i.valor) : `${formatarNumero(i.valor)}%`}
              </Text>
            </View>
          ))}
        </View>
      </Estado>
      {carteira.dados && carteira.dados.resumo.linhas.length > 0 && (
        <Cartao titulo={t('💼 Minha carteira')}>
          <Text style={[e.titulo, { fontSize: 24 }]}>{formatarReais(carteira.dados.resumo.valorAtual)}</Text>
          <View style={e.linha}>
            <Text style={e.secundario}>{t('Hoje')}</Text>
            <Variacao valor={carteira.dados.resumo.variacaoDiaPct} />
          </View>
          <View style={e.linha}>
            <Text style={e.secundario}>{t('Resultado')}</Text>
            <Text style={e.texto}>
              {formatarReais(carteira.dados.resumo.resultado)} ({formatarPercentual(carteira.dados.resumo.resultadoPct, 1, true)})
            </Text>
          </View>
          <View style={e.linha}>
            <Text style={e.secundario}>{t('Renda mensal estimada')}</Text>
            <Text style={e.texto}>{formatarReais(carteira.dados.resumo.rendaMensalEstimada)}</Text>
          </View>
          <Text style={e.secundario}>{t('Para registrar compras e vendas, use o app do computador.')}</Text>
        </Cartao>
      )}
      <Cartao titulo="⭐ Favoritos">
        <Estado
          carregando={favoritos.carregando}
          erro={favoritos.erro}
          vazio={favoritos.dados?.length === 0 && t('Busque um ativo e toque na estrela.')}
        >
          {favoritos.dados?.map((c) => (
            <Linha key={c.ticker} c={c} abrir={abrir} />
          ))}
        </Estado>
      </Cartao>
      <Cartao titulo={t('📈 Altas e 📉 baixas do dia')}>
        {[...(geral.dados?.altas ?? []), ...(geral.dados?.baixas ?? [])].map((c) => (
          <Linha key={c.ticker} c={c} abrir={abrir} />
        ))}
      </Cartao>
      <Text style={e.secundario}>{t('Ferramenta de análise e estudo. Não é recomendação de investimento.')}</Text>
    </ScrollView>
  );
}
