import { Pressable, Text, View } from 'react-native';
import { useAparencia } from '../aparencia';
import { useT } from '../i18n';
import { paleta, TEMAS, useTema, type Modo, type NomeTema } from '../tema';
import { Cartao } from '../ui';

function Opcao({ ativo, rotulo, onPress }: { ativo: boolean; rotulo: string; onPress: () => void }) {
  const { cores, e } = useTema();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: ativo }}
      onPress={onPress}
      style={[e.botao, { flex: 1, paddingVertical: 8, paddingHorizontal: 6 }, ativo && e.botaoPrimario]}
    >
      <Text style={[e.textoBotao, { fontSize: 13 }, ativo && { color: cores.sobreDestaque }]}>{rotulo}</Text>
    </Pressable>
  );
}

/** Idioma, modo claro/escuro/sistema e template. Fica salvo neste celular. */
export function AparenciaCartao() {
  const t = useT();
  const { e, cores, escuro } = useTema();
  const ap = useAparencia();
  const modos: [Modo, string][] = [
    ['escuro', '🌙 Escuro'],
    ['claro', '☀️ Claro'],
    ['sistema', '📱 Sistema'],
  ];
  return (
    <Cartao titulo={t('🎨 Aparência e idioma')}>
      <Text style={e.secundario}>{t('Idioma')}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Opcao ativo={ap.idioma === 'pt'} rotulo="Português" onPress={() => ap.salvar({ idioma: 'pt' })} />
        <Opcao ativo={ap.idioma === 'en'} rotulo="English" onPress={() => ap.salvar({ idioma: 'en' })} />
      </View>
      <Text style={e.secundario}>{t('Modo')}</Text>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {modos.map(([id, nome]) => (
          <Opcao key={id} ativo={ap.modo === id} rotulo={t(nome)} onPress={() => ap.salvar({ modo: id })} />
        ))}
      </View>
      <Text style={e.secundario}>{t('Template')}</Text>
      {TEMAS.map((tema) => {
        const p = paleta(tema.id as NomeTema, escuro);
        const ativo = ap.tema === tema.id;
        return (
          <Pressable
            key={tema.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: ativo }}
            onPress={() => ap.salvar({ tema: tema.id })}
            style={[e.linha, e.item, { justifyContent: 'flex-start', gap: 10 }]}
          >
            <View style={{ flexDirection: 'row', gap: 3 }}>
              {[p.fundo, p.destaque, p.alta, p.baixa].map((c) => (
                <View
                  key={c}
                  style={{ width: 16, height: 22, borderRadius: 4, backgroundColor: c, borderWidth: 1, borderColor: cores.linha }}
                />
              ))}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[e.texto, { fontWeight: '700' }]}>{t(tema.nome)}</Text>
              <Text style={e.secundario}>{t(tema.descricao)}</Text>
            </View>
            <Text style={{ color: cores.destaque, fontSize: 18 }}>{ativo ? '●' : '○'}</Text>
          </Pressable>
        );
      })}
    </Cartao>
  );
}
