import { StyleSheet } from 'react-native';

export const cores = {
  fundo: '#0d1117',
  fundo2: '#161b22',
  fundo3: '#1f2630',
  linha: '#2a313c',
  texto: '#e6edf3',
  texto2: '#8b949e',
  destaque: '#4f9dff',
  alta: '#2fbf71',
  baixa: '#f0524f',
  atencao: '#e3b341',
};

export const corVariacao = (v: number | null | undefined) => (v == null || v === 0 ? cores.texto2 : v > 0 ? cores.alta : cores.baixa);

export const e = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 16, gap: 12, paddingBottom: 32 },
  titulo: { color: cores.texto, fontSize: 22, fontWeight: '700' },
  subtitulo: { color: cores.texto, fontSize: 16, fontWeight: '600' },
  texto: { color: cores.texto, fontSize: 15 },
  secundario: { color: cores.texto2, fontSize: 13 },
  cartao: { backgroundColor: cores.fundo2, borderColor: cores.linha, borderWidth: 1, borderRadius: 12, padding: 14, gap: 8 },
  linha: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  entrada: {
    backgroundColor: cores.fundo3,
    borderColor: cores.linha,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: cores.texto,
    fontSize: 15,
  },
  botao: {
    backgroundColor: cores.fundo3,
    borderColor: cores.linha,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  botaoPrimario: { backgroundColor: cores.destaque, borderColor: cores.destaque },
  botaoPerigo: { borderColor: cores.baixa },
  textoBotao: { color: cores.texto, fontWeight: '600' },
  erro: { color: cores.baixa },
  item: { paddingVertical: 10, borderBottomColor: cores.linha, borderBottomWidth: StyleSheet.hairlineWidth },
});
