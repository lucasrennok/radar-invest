import { formatarNumero, formatarPercentual, formatarReais } from '@radar/shared';
import { useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useDados, useEstado } from '../estado';
import { cores, e } from '../tema';
import { Botao, Cartao, Entrada, Estado, MiniGrafico, Variacao } from '../ui';

type Tec = { tendencia: string; retornoPeriodo: number; volatilidadeAnual: number; drawdownMaximo: number; rsi14: number | null };
type Ind = {
  pl: number | null;
  pvp: number | null;
  dividendYield: number | null;
  roe: number | null;
  pontosDeAtencao: string[];
  pontosPositivos: string[];
};

function Par({ r, v, cor }: { r: string; v: string; cor?: string }) {
  return (
    <View style={e.linha}>
      <Text style={e.secundario}>{r}</Text>
      <Text style={[e.texto, cor ? { color: cor } : null]}>{v}</Text>
    </View>
  );
}

export function Ativo({ ticker, voltar }: { ticker: string; voltar: () => void }) {
  const { api } = useEstado();
  const analise = useDados(() => api.analise(ticker), [api, ticker]);
  const historico = useDados(() => api.historico(ticker, '6mo'), [api, ticker]);
  const noticias = useDados(() => api.noticias(ticker), [api, ticker]);
  const favs = useDados(() => api.favoritos(), [api]);
  const [valorAlerta, setValorAlerta] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const fav = favs.dados?.find((f) => f.ticker === ticker);
  const a = analise.dados;
  const tec = a?.tecnico as Tec | undefined;
  const ind = a?.indicadores as Ind | undefined;

  async function criarAlerta(condicao: 'preco_abaixo' | 'preco_acima') {
    const valor = Number(valorAlerta.replace(/\./g, '').replace(',', '.'));
    try {
      await api.criarAlerta({ ticker, condicao, valor });
      setMsg(`Alerta criado: ${condicao === 'preco_abaixo' ? 'abaixo' : 'acima'} de ${formatarReais(valor)}.`);
      setValorAlerta('');
    } catch (err) {
      setMsg((err as Error).message);
    }
  }

  return (
    <ScrollView
      style={e.tela}
      contentContainerStyle={e.conteudo}
      refreshControl={<RefreshControl refreshing={false} onRefresh={analise.recarregar} />}
    >
      <Pressable onPress={voltar} hitSlop={12}>
        <Text style={{ color: cores.destaque }}>← Voltar</Text>
      </Pressable>
      <Estado carregando={analise.carregando} erro={analise.erro}>
        {a && (
          <>
            <View style={e.linha}>
              <View style={{ flex: 1 }}>
                <Text style={e.titulo}>{ticker}</Text>
                <Text style={e.secundario}>{a.cotacao.nome}</Text>
              </View>
              <Pressable
                hitSlop={12}
                onPress={async () => {
                  if (fav) await api.removerFavorito(fav.id);
                  else await api.adicionarFavorito({ ticker, tipo: /11$/.test(ticker) ? 'fii' : 'acao' });
                  await favs.recarregar();
                }}
              >
                <Text style={{ fontSize: 28, color: cores.atencao }}>{fav ? '★' : '☆'}</Text>
              </Pressable>
            </View>
            <View style={[e.linha, { justifyContent: 'flex-start' }]}>
              <Text style={[e.titulo, { fontSize: 28 }]}>{formatarReais(a.cotacao.preco)}</Text>
              <Variacao valor={a.cotacao.variacaoDia} />
            </View>
            <Cartao titulo="Últimos 6 meses">
              <MiniGrafico precos={(historico.dados ?? []).map((p) => p.fechamento)} />
            </Cartao>
            {tec && (
              <Cartao titulo="📊 Técnico (1 ano)">
                <Par
                  r="Tendência"
                  v={tec.tendencia}
                  cor={tec.tendencia === 'alta' ? cores.alta : tec.tendencia === 'baixa' ? cores.baixa : undefined}
                />
                <Par r="Retorno no período" v={formatarPercentual(tec.retornoPeriodo)} />
                <Par r="Volatilidade anual" v={formatarPercentual(tec.volatilidadeAnual).replace('+', '')} />
                <Par r="Maior queda" v={formatarPercentual(-Math.abs(tec.drawdownMaximo))} cor={cores.baixa} />
                <Par r="IFR (14)" v={formatarNumero(tec.rsi14)} />
              </Cartao>
            )}
            {ind && (
              <Cartao titulo="🏦 Fundamentos">
                <Par r="P/L" v={formatarNumero(ind.pl)} />
                <Par r="P/VP" v={formatarNumero(ind.pvp)} />
                <Par r="Dividend yield" v={formatarPercentual(ind.dividendYield).replace('+', '')} />
                <Par r="ROE" v={formatarPercentual(ind.roe).replace('+', '')} />
                {ind.pontosPositivos.map((p) => (
                  <Text key={p} style={{ color: cores.alta }}>
                    ✓ {p}
                  </Text>
                ))}
                {ind.pontosDeAtencao.map((p) => (
                  <Text key={p} style={{ color: cores.atencao }}>
                    ! {p}
                  </Text>
                ))}
              </Cartao>
            )}
            <Cartao titulo="🔔 Avisar quando o preço…">
              <Entrada
                rotulo="Preço (R$)"
                value={valorAlerta}
                onChangeText={setValorAlerta}
                keyboardType="decimal-pad"
                placeholder={formatarNumero(a.cotacao.preco)}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Botao titulo="Cair abaixo" onPress={() => criarAlerta('preco_abaixo')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Botao titulo="Subir acima" onPress={() => criarAlerta('preco_acima')} />
                </View>
              </View>
              {msg && <Text style={e.secundario}>{msg}</Text>}
            </Cartao>
            <Cartao titulo="📰 Notícias">
              <Estado carregando={noticias.carregando} vazio={noticias.dados?.noticias.length === 0 && 'Nenhuma notícia recente.'}>
                {noticias.dados?.noticias.slice(0, 8).map((n) => (
                  <Pressable key={n.link} style={e.item} onPress={() => void Linking.openURL(n.link)}>
                    <Text style={e.texto}>
                      {n.sentimento === 'positivo' ? '🟢' : n.sentimento === 'negativo' ? '🔴' : '⚪'} {n.titulo}
                    </Text>
                    <Text style={e.secundario}>{n.fonte}</Text>
                  </Pressable>
                ))}
              </Estado>
            </Cartao>
          </>
        )}
      </Estado>
    </ScrollView>
  );
}
