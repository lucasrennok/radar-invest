import { ApiError } from '@radar/shared';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text } from 'react-native';
import { useEstado } from '../estado';
import { cores, e } from '../tema';
import { Botao, Entrada } from '../ui';

export function Entrar() {
  const { api, entrar, servidor, trocarServidor } = useEstado();
  const [modo, setModo] = useState<'entrar' | 'cadastrar'>('entrar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [url, setUrl] = useState(servidor);
  const [verServidor, setVerServidor] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    setErro(null);
    setEnviando(true);
    try {
      if (url !== servidor) await trocarServidor(url);
      if (modo === 'cadastrar') await api.cadastrar({ nome, email, senha });
      await entrar(email, senha);
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : 'Não consegui falar com o servidor. Confira o endereço e a internet.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={e.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[e.conteudo, { flexGrow: 1, justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
        <Text style={[e.titulo, { fontSize: 28 }]}>📡 Radar Invest</Text>
        <Text style={e.secundario}>Métricas, alertas e notícias dos seus investimentos.</Text>
        {modo === 'cadastrar' && <Entrada rotulo="Nome" value={nome} onChangeText={setNome} autoComplete="name" />}
        <Entrada
          rotulo="E-mail"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <Entrada
          rotulo="Senha"
          value={senha}
          onChangeText={setSenha}
          secureTextEntry
          autoComplete={modo === 'cadastrar' ? 'new-password' : 'current-password'}
        />
        {modo === 'cadastrar' && <Text style={e.secundario}>Mínimo de 10 caracteres, com letras e números.</Text>}
        {verServidor && <Entrada rotulo="Servidor da API" value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" />}
        {erro && <Text style={e.erro}>{erro}</Text>}
        <Botao
          titulo={enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}
          tipo="primario"
          onPress={enviar}
          desativado={enviando}
        />
        <Pressable onPress={() => setModo(modo === 'entrar' ? 'cadastrar' : 'entrar')}>
          <Text style={{ color: cores.destaque, textAlign: 'center', padding: 8 }}>
            {modo === 'entrar' ? 'Criar uma conta' : 'Já tenho conta'}
          </Text>
        </Pressable>
        <Pressable onPress={() => setVerServidor((v) => !v)}>
          <Text style={[e.secundario, { textAlign: 'center' }]}>⚙️ Servidor</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
