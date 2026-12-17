import { ApiError } from '@radar/shared';
import {
  ArrowRight,
  BellRing,
  BriefcaseBusiness,
  ChartCandlestick,
  Eye,
  EyeOff,
  Languages,
  Lock,
  Mail,
  Radar,
  Server,
  ShieldCheck,
  TrendingUp,
  User,
  type LucideIcon,
} from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { DocumentoLegal, type TipoDocumento } from '../componentes/Legal';
import { useT } from '../i18n';
import { useApp } from '../lib/contexto';

function CampoIcone({ icone: Icone, rotulo, dica, children }: { icone: LucideIcon; rotulo: string; dica?: string; children: ReactNode }) {
  return (
    <label className="campo campo-icone">
      <span>{rotulo}</span>
      <div className="entrada-icone">
        <Icone size={18} />
        {children}
      </div>
      {dica && <small>{dica}</small>}
    </label>
  );
}

const RECURSOS: { icone: LucideIcon; titulo: string; texto: string }[] = [
  { icone: BriefcaseBusiness, titulo: 'Carteira completa', texto: 'Resultado por ativo, alocação e renda mensal estimada.' },
  { icone: BellRing, titulo: 'Alertas de preço', texto: 'Aviso de quedas e altas no computador e no celular.' },
  { icone: ChartCandlestick, titulo: 'Análise do ativo', texto: 'Indicadores técnicos, fundamentos e notícias.' },
  { icone: ShieldCheck, titulo: 'Seus dados protegidos', texto: 'Senha com Argon2, notas cifradas e exclusão quando quiser.' },
];

export function Entrar() {
  const t = useT();
  const { api, entrar, config, salvarConfig } = useApp();
  const [modo, setModo] = useState<'entrar' | 'cadastrar'>('entrar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [aceite, setAceite] = useState(false);
  const [servidor, setServidor] = useState(config.servidor);
  const [mostrarServidor, setMostrarServidor] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [documento, setDocumento] = useState<TipoDocumento | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    if (modo === 'cadastrar' && !aceite) {
      setErro(t('Para criar a conta, aceite os Termos de uso e a Política de privacidade.'));
      return;
    }
    setEnviando(true);
    try {
      if (servidor !== config.servidor) await salvarConfig({ servidor });
      if (modo === 'cadastrar') await api.cadastrar({ nome, email, senha, aceiteTermos: aceite });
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

  const trocarModo = (m: 'entrar' | 'cadastrar') => {
    setModo(m);
    setErro(null);
  };

  return (
    <div className="tela-login">
      <section className="login-vitrine" aria-hidden="false">
        <div className="marca-login">
          <span className="logo">
            <Radar size={22} strokeWidth={2.2} />
          </span>
          <strong>Radar Invest</strong>
        </div>
        <div className="vitrine-texto">
          <h2>{t('Seus investimentos em um só radar.')}</h2>
          <p>
            {t('Acompanhe carteira, favoritos e alertas, com métricas e notícias que importam. Só análise: o app nunca negocia por você.')}
          </p>
        </div>
        <ul className="recursos">
          {RECURSOS.map(({ icone: Icone, titulo, texto }) => (
            <li key={titulo}>
              <span className="icone-recurso">
                <Icone size={19} />
              </span>
              <div>
                <strong>{t(titulo)}</strong>
                <small>{t(texto)}</small>
              </div>
            </li>
          ))}
        </ul>
        <div className="vitrine-cartoes" aria-hidden="true">
          <div className="mini-cartao um">
            <span className="icone-recurso">
              <TrendingUp size={16} />
            </span>
            <div>
              <small>{t('Patrimônio')}</small>
              <strong>+4,0%</strong>
            </div>
          </div>
          <div className="mini-cartao dois">
            <span className="icone-recurso">
              <BellRing size={16} />
            </span>
            <div>
              <small>PETR4</small>
              <strong>{t('Alerta disparado')}</strong>
            </div>
          </div>
          <svg className="vitrine-grafico" viewBox="0 0 320 120" preserveAspectRatio="none">
            <defs>
              <linearGradient id="vitrineArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="currentColor" stopOpacity="0.35" />
                <stop offset="1" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0,92 L28,80 L56,86 L84,64 L112,70 L140,50 L168,58 L196,38 L224,44 L252,26 L280,32 L320,12 L320,120 L0,120 Z"
              fill="url(#vitrineArea)"
            />
            <path
              d="M0,92 L28,80 L56,86 L84,64 L112,70 L140,50 L168,58 L196,38 L224,44 L252,26 L280,32 L320,12"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </section>

      <section className="login-lado">
        <button
          type="button"
          className="botao-barra idioma-login"
          onClick={() => void salvarConfig({ idioma: config.idioma === 'en' ? 'pt' : 'en' })}
        >
          <Languages size={17} /> {config.idioma === 'en' ? 'Português' : 'English'}
        </button>

        <form className="login" onSubmit={enviar}>
          <div className="marca-login so-celular">
            <span className="logo">
              <Radar size={20} strokeWidth={2.2} />
            </span>
            <strong>Radar Invest</strong>
          </div>
          <h1>{modo === 'entrar' ? t('Bem-vindo de volta') : t('Crie sua conta')}</h1>
          <p className="subtitulo">
            {modo === 'entrar' ? t('Entre para ver sua carteira e seus alertas.') : t('Leva menos de um minuto.')}
          </p>

          <div className="segmentado abas-login" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={modo === 'entrar'}
              className={modo === 'entrar' ? 'ativo' : ''}
              onClick={() => trocarModo('entrar')}
            >
              {t('Entrar')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modo === 'cadastrar'}
              className={modo === 'cadastrar' ? 'ativo' : ''}
              onClick={() => trocarModo('cadastrar')}
            >
              {t('Criar conta')}
            </button>
          </div>

          {modo === 'cadastrar' && (
            <CampoIcone icone={User} rotulo={t('Nome')}>
              <input
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
                minLength={2}
                autoComplete="name"
                placeholder={t('Como quer ser chamado')}
              />
            </CampoIcone>
          )}
          <CampoIcone icone={Mail} rotulo={t('E-mail')}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="voce@email.com"
            />
          </CampoIcone>
          <CampoIcone
            icone={Lock}
            rotulo={t('Senha')}
            dica={modo === 'cadastrar' ? t('Mínimo de 10 caracteres, com letras e números.') : undefined}
          >
            <input
              type={verSenha ? 'text' : 'password'}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
              autoComplete={modo === 'cadastrar' ? 'new-password' : 'current-password'}
            />
            <button
              type="button"
              className="ver-senha"
              onClick={() => setVerSenha((v) => !v)}
              aria-label={verSenha ? t('Esconder senha') : t('Mostrar senha')}
            >
              {verSenha ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </CampoIcone>

          {mostrarServidor && (
            <CampoIcone icone={Server} rotulo={t('Servidor')} dica={t('Endereço da sua API (https://… ou http://localhost:3333).')}>
              <input value={servidor} onChange={(e) => setServidor(e.target.value)} />
            </CampoIcone>
          )}

          {modo === 'cadastrar' && (
            <label className="check aceite">
              <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} />
              <span>
                {t('Li e aceito os')}{' '}
                <button type="button" className="link" onClick={() => setDocumento('termos')}>
                  {t('Termos de uso')}
                </button>{' '}
                {t('e a')}{' '}
                <button type="button" className="link" onClick={() => setDocumento('privacidade')}>
                  {t('Política de privacidade')}
                </button>
              </span>
            </label>
          )}

          {erro && <p className="erro">{erro}</p>}
          <button className="primario botao-grande" disabled={enviando}>
            {enviando ? t('Aguarde…') : modo === 'entrar' ? t('Entrar') : t('Criar conta')}
            {!enviando && <ArrowRight size={18} />}
          </button>

          <div className="links">
            <button type="button" className="link" onClick={() => setMostrarServidor((v) => !v)}>
              <Server size={15} /> {t('Servidor')}
            </button>
            <span className="links-legais">
              <button type="button" className="link" onClick={() => setDocumento('termos')}>
                {t('Termos de uso')}
              </button>
              ·
              <button type="button" className="link" onClick={() => setDocumento('privacidade')}>
                {t('Privacidade')}
              </button>
            </span>
          </div>
        </form>
      </section>
      {documento && <DocumentoLegal tipo={documento} fechar={() => setDocumento(null)} />}
    </div>
  );
}
