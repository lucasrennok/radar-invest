import { ApiError } from '@radar/shared';
import { useState, type FormEvent } from 'react';
import { Campo } from '../componentes/ui';
import { useApp } from '../lib/contexto';

export function Entrar() {
  const { api, entrar, config, salvarConfig } = useApp();
  const [modo, setModo] = useState<'entrar' | 'cadastrar'>('entrar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [servidor, setServidor] = useState(config.servidor);
  const [mostrarServidor, setMostrarServidor] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      if (servidor !== config.servidor) await salvarConfig({ servidor });
      if (modo === 'cadastrar') await api.cadastrar({ nome, email, senha });
      await entrar(email, senha);
    } catch (err) {
      setErro(
        err instanceof ApiError
          ? err.message
          : err instanceof Error && /fetch|network|Failed/i.test(err.message)
            ? 'Não consegui falar com o servidor. Confira o endereço.'
            : (err as Error).message,
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="tela-login">
      <form className="cartao login" onSubmit={enviar}>
        <h1>📡 Radar Invest</h1>
        <p className="subtitulo">Métricas, alertas e notícias dos seus investimentos.</p>
        {modo === 'cadastrar' && (
          <Campo rotulo="Nome">
            <input value={nome} onChange={(e) => setNome(e.target.value)} required minLength={2} autoComplete="name" />
          </Campo>
        )}
        <Campo rotulo="E-mail">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </Campo>
        <Campo rotulo="Senha" dica={modo === 'cadastrar' ? 'Mínimo de 10 caracteres, com letras e números.' : undefined}>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
            autoComplete={modo === 'cadastrar' ? 'new-password' : 'current-password'}
          />
        </Campo>
        {mostrarServidor && (
          <Campo rotulo="Servidor" dica="Endereço da sua API (https://… ou http://localhost:3333).">
            <input value={servidor} onChange={(e) => setServidor(e.target.value)} />
          </Campo>
        )}
        {erro && <p className="erro">{erro}</p>}
        <button className="primario" disabled={enviando}>
          {enviando ? 'Aguarde…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}
        </button>
        <div className="links">
          <button type="button" className="link" onClick={() => setModo(modo === 'entrar' ? 'cadastrar' : 'entrar')}>
            {modo === 'entrar' ? 'Criar uma conta' : 'Já tenho conta'}
          </button>
          <button type="button" className="link" onClick={() => setMostrarServidor((v) => !v)}>
            ⚙️ Servidor
          </button>
        </div>
      </form>
    </div>
  );
}
