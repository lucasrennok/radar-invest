import { formatarPercentual, formatarReais, jurosCompostos, simularRendaFixa, type TipoRendaFixa } from '@radar/shared';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useDados, useEstado } from '../estado';
import { cores, e } from '../tema';
import { Cartao, Entrada } from '../ui';

const num = (t: string) => Number(t.replace(/\./g, '').replace(',', '.'));
const TIPOS: [TipoRendaFixa, string][] = [
  ['pos_cdi', '% CDI'],
  ['pre', 'Prefixado'],
  ['ipca', 'IPCA+'],
  ['poupanca', 'Poupança'],
];

export function Calculadora() {
  const { api } = useEstado();
  const ind = useDados(() => api.indicadores(), [api]);
  const taxa = (c: string, p: number) => (ind.dados?.find((i) => i.codigo === c)?.valor ?? p) / 100;
  const [tipo, setTipo] = useState<TipoRendaFixa>('pos_cdi');
  const [inicial, setInicial] = useState('10000');
  const [aporte, setAporte] = useState('500');
  const [meses, setMeses] = useState('24');
  const [taxaTxt, setTaxa] = useState('110');
  const [isento, setIsento] = useState(false);

  const r = useMemo(() => {
    try {
      return simularRendaFixa({
        tipo,
        valorInicial: num(inicial),
        aporteMensal: num(aporte) || 0,
        meses: Math.round(num(meses)),
        taxa: num(taxaTxt) / 100,
        cdiAnual: taxa('cdi', 14.15),
        ipcaAnual: taxa('ipca', 4.6),
        selicAnual: taxa('selic', 14.25),
        isentoIR: isento,
      });
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipo, inicial, aporte, meses, taxaTxt, isento, ind.dados]);

  const semRendimento = useMemo(() => {
    try {
      return jurosCompostos({ valorInicial: num(inicial), aporteMensal: num(aporte) || 0, taxaAnual: 0, meses: Math.round(num(meses)) });
    } catch {
      return null;
    }
  }, [inicial, aporte, meses]);

  return (
    <ScrollView style={e.tela} contentContainerStyle={e.conteudo} keyboardShouldPersistTaps="handled">
      <Text style={e.titulo}>🧮 Renda fixa</Text>
      <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
        {TIPOS.map(([t, n]) => (
          <Pressable key={t} onPress={() => setTipo(t)} style={[e.botao, { paddingVertical: 7 }, tipo === t && e.botaoPrimario]}>
            <Text style={[e.textoBotao, tipo === t && { color: '#fff' }]}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <Entrada rotulo="Valor inicial (R$)" value={inicial} onChangeText={setInicial} keyboardType="decimal-pad" />
      <Entrada rotulo="Aporte mensal (R$)" value={aporte} onChangeText={setAporte} keyboardType="decimal-pad" />
      <Entrada rotulo="Prazo (meses)" value={meses} onChangeText={setMeses} keyboardType="number-pad" />
      {tipo !== 'poupanca' && (
        <Entrada
          rotulo={{ pos_cdi: '% do CDI', pre: 'Taxa ao ano (%)', ipca: 'IPCA + (% a.a.)', poupanca: '' }[tipo]}
          value={taxaTxt}
          onChangeText={setTaxa}
          keyboardType="decimal-pad"
        />
      )}
      {tipo !== 'poupanca' && (
        <View style={e.linha}>
          <Text style={e.texto}>Isento de IR (LCI/LCA)</Text>
          <Switch value={isento} onValueChange={setIsento} trackColor={{ true: cores.destaque, false: cores.fundo3 }} />
        </View>
      )}
      <Cartao titulo="Resultado">
        {r ? (
          <>
            {[
              ['Investido', formatarReais(r.totalInvestido)],
              ['Bruto', formatarReais(r.valorBruto)],
              ['IR + IOF', `− ${formatarReais(r.impostoRenda + r.iof)}`],
              ['Líquido', formatarReais(r.valorLiquido)],
              ['Rendimento', `${formatarReais(r.rendimentoLiquido)} (${formatarPercentual(r.rentabilidadeLiquida)})`],
              ['Parado na conta', formatarReais(semRendimento?.valorFinal)],
            ].map(([k, v]) => (
              <View key={k} style={e.linha}>
                <Text style={e.secundario}>{k}</Text>
                <Text style={[e.texto, k === 'Líquido' && { color: cores.destaque, fontWeight: '700' }]}>{v}</Text>
              </View>
            ))}
          </>
        ) : (
          <Text style={e.erro}>Confira os valores.</Text>
        )}
      </Cartao>
      <Text style={e.secundario}>A calculadora completa (comparar títulos, ações e FIIs, preço teto) está no app do computador.</Text>
    </ScrollView>
  );
}
