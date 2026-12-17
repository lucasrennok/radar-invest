import { ApiError } from '@radar/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useEstado } from '../estado';
import { useTema } from '../tema';
import { Botao, Entrada } from '../ui';
import { useAparencia } from '../aparencia';
import { useT } from '../i18n';
import { abrirDocumentoLegal } from '../legal';

export function Entrar() {
  const t = useT();
  const aparencia = useAparencia();
  const { cores, e } = useTema();
  const { api, entrar, servidor, trocarServidor } = useEstado();
  const [modo, setModo] = useState<'entrar' | 'cadastrar'>('entrar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [url, setUrl] = useState(servidor);
  const [verServidor, setVerServidor] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aceite, setAceite] = useState(false);

  async function enviar() {
    setErro(null);
    if (modo === 'cadastrar' && !aceite) {
      setErro(t('Para criar a conta, aceite os Termos de uso e a Política de privacidade.'));
      return;
    }
    setEnviando(true);
    try {
      if (url !== servidor) await trocarServidor(url);
      if (modo === 'cadastrar') await api.cadastrar({ nome, email, senha, aceiteTermos: aceite });
      await entrar(email, senha);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : t('Não consegui falar com o servidor. Confira o endereço e a internet.'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={e.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[e.conteudo, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
        <Text style={[e.titulo, { fontSize: 28 }]}>{t('📡 Radar Invest')}</Text>
        <Text style={e.secundario}>{t('Métricas, alertas e notícias dos seus investimentos.')}</Text>
        {modo === 'cadastrar' && <Entrada rotulo={t('Nome')} value={nome} onChangeText={setNome} autoComplete="name" />}
        <Entrada
          rotulo="E-mail"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <Entrada
          rotulo={t('Senha')}
          value={senha}
          onChangeText={setSenha}
          secureTextEntry
          autoComplete={modo === 'cadastrar' ? 'new-password' : 'current-password'}
        />
        {modo === 'cadastrar' && <Text style={e.secundario}>{t('Mínimo de 10 caracteres, com letras e números.')}</Text>}
        {modo === 'cadastrar' && (
          <View style={[e.linha, { gap: 10 }]}>
            <Switch value={aceite} onValueChange={setAceite} trackColor={{ true: cores.destaque, false: cores.fundo3 }} />
            <Text style={[e.secundario, { flex: 1 }]}>
              {t('Li e aceito os')}{' '}
              <Text style={{ color: cores.destaque }} onPress={() => abrirDocumentoLegal('termos', aparencia.idioma)}>
                {t('Termos de uso')}
              </Text>{' '}
              {t('e a')}{' '}
              <Text style={{ color: cores.destaque }} onPress={() => abrirDocumentoLegal('privacidade', aparencia.idioma)}>
                {t('Política de privacidade')}
              </Text>
            </Text>
          </View>
        )}
        {verServidor && (
          <Entrada rotulo={t('Servidor da API')} value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" />
        )}
        {erro && <Text style={e.erro}>{erro}</Text>}
        <Botao
          titulo={enviando ? t('Aguarde…') : modo === 'entrar' ? t('Entrar') : t('Criar conta')}
          tipo="primario"
          onPress={enviar}
          desativado={enviando}
        />
        <Pressable onPress={() => setModo(modo === 'entrar' ? 'cadastrar' : 'entrar')}>
          <Text style={{ color: cores.destaque, textAlign: 'center', padding: 8 }}>
            {modo === 'entrar' ? t('Criar uma conta') : t('Já tenho conta')}
          </Text>
        </Pressable>
        <Pressable onPress={() => setVerServidor((v) => !v)}>
          <Text style={[e.secundario, { textAlign: 'center' }]}>{t('⚙️ Servidor')}</Text>
        </Pressable>
        <Pressable onPress={() => aparencia.salvar({ idioma: aparencia.idioma === 'en' ? 'pt' : 'en' })}>
          <Text style={[e.secundario, { textAlign: 'center', padding: 8 }]}>🌐 {aparencia.idioma === 'en' ? 'Português' : 'English'}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
