import { Languages, Radar, Server } from 'lucide-react';
import { ApiError } from '@radar/shared';
import { useState, type FormEvent } from 'react';
import { Campo } from '../componentes/ui';
import { useApp } from '../lib/contexto';
import { useT } from '../i18n';

export function Entrar() {
  const t = useT();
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
            ? t('Não consegui falar com o servidor. Confira o endereço.')
            : (err as Error).message,
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="tela-login">
      <form className="cartao login" onSubmit={enviar}>
        <div className="marca-login">
          <span className="logo">
            <Radar size={20} strokeWidth={2.2} />
          </span>
          <h1>Radar Invest</h1>
        </div>
        <p className="subtitulo">{t('Métricas, alertas e notícias dos seus investimentos.')}</p>
        {modo === 'cadastrar' && (
          <Campo rotulo={t('Nome')}>
            <input value={nome} onChange={(e) => setNome(e.target.value)} required minLength={2} autoComplete="name" />
          </Campo>
        )}
        <Campo rotulo={t('E-mail')}>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </Campo>
        <Campo rotulo={t('Senha')} dica={modo === 'cadastrar' ? t('Mínimo de 10 caracteres, com letras e números.') : undefined}>
          <input
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
            autoComplete={modo === 'cadastrar' ? 'new-password' : 'current-password'}
          />
        </Campo>
        {mostrarServidor && (
          <Campo rotulo={t('Servidor')} dica={t('Endereço da sua API (https://… ou http://localhost:3333).')}>
            <input value={servidor} onChange={(e) => setServidor(e.target.value)} />
          </Campo>
        )}
        {erro && <p className="erro">{erro}</p>}
        <button className="primario" disabled={enviando}>
          {enviando ? t('Aguarde…') : modo === 'entrar' ? t('Entrar') : t('Criar conta')}
        </button>
        <div className="links">
          <button type="button" className="link" onClick={() => setModo(modo === 'entrar' ? 'cadastrar' : 'entrar')}>
            {modo === 'entrar' ? t('Criar uma conta') : t('Já tenho conta')}
          </button>
          <button type="button" className="link" onClick={() => setMostrarServidor((v) => !v)}>
            <Server size={15} /> {t('Servidor')}
          </button>
          <button type="button" className="link" onClick={() => void salvarConfig({ idioma: config.idioma === 'en' ? 'pt' : 'en' })}>
            <Languages size={15} /> {config.idioma === 'en' ? 'Português' : 'English'}
          </button>
        </div>
      </form>
    </div>
  );
}
