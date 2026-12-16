import { formatarPercentual } from '@radar/shared';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTema } from './tema';

export function Botao({
  titulo,
  onPress,
  tipo,
  desativado,
}: {
  titulo: string;
  onPress: () => void;
  tipo?: 'primario' | 'perigo';
  desativado?: boolean;
}) {
  const { cores, e } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={desativado}
      onPress={onPress}
      style={({ pressed }) => [
        e.botao,
        tipo === 'primario' && e.botaoPrimario,
        tipo === 'perigo' && e.botaoPerigo,
        (pressed || desativado) && { opacity: 0.6 },
      ]}
    >
      <Text style={[e.textoBotao, tipo === 'perigo' && { color: cores.baixa }, tipo === 'primario' && { color: cores.sobreDestaque }]}>
        {titulo}
      </Text>
    </Pressable>
  );
}

export function Entrada({ rotulo, ...props }: TextInputProps & { rotulo: string }) {
  const { cores, e } = useTema();
  return (
    <View style={{ gap: 4 }}>
      <Text style={e.secundario}>{rotulo}</Text>
      <TextInput placeholderTextColor={cores.texto2} style={e.entrada} {...props} />
    </View>
  );
}

export function Cartao({ titulo, children }: { titulo?: string; children: ReactNode }) {
  const { e } = useTema();
  return (
    <View style={e.cartao}>
      {titulo && <Text style={e.subtitulo}>{titulo}</Text>}
      {children}
    </View>
  );
}

export function Variacao({ valor }: { valor: number | null | undefined }) {
  const { corVariacao } = useTema();
  return <Text style={{ color: corVariacao(valor), fontWeight: '600' }}>{formatarPercentual(valor, 2, true)}</Text>;
}

export function Estado({
  carregando,
  erro,
  vazio,
  children,
}: {
  carregando?: boolean;
  erro?: string | null;
  vazio?: string | false;
  children?: ReactNode;
}) {
  const { cores, e } = useTema();
  if (carregando) return <ActivityIndicator color={cores.destaque} style={{ padding: 16 }} />;
  if (erro) return <Text style={[e.erro, { padding: 8 }]}>⚠️ {erro}</Text>;
  if (vazio) return <Text style={[e.secundario, { padding: 8 }]}>{vazio}</Text>;
  return <>{children}</>;
}

/** Gráfico simples de linha feito com barras finas (sem biblioteca nativa extra). */
export function MiniGrafico({ precos, altura = 120 }: { precos: number[]; altura?: number }) {
  const { cores } = useTema();
  if (precos.length < 2) return null;
  const amostra = precos.filter((_, i) => i % Math.ceil(precos.length / 90) === 0);
  const min = Math.min(...amostra);
  const max = Math.max(...amostra);
  const cor = amostra.at(-1)! >= amostra[0]! ? cores.alta : cores.baixa;
  return (
    <View style={{ height: altura, flexDirection: 'row', alignItems: 'flex-end', gap: 1 }} accessibilityLabel="Gráfico de preço">
      {amostra.map((p, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: Math.max(2, ((p - min) / (max - min || 1)) * altura),
            backgroundColor: cor,
            opacity: 0.35 + (0.65 * i) / amostra.length,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
          }}
        />
      ))}
    </View>
  );
}
