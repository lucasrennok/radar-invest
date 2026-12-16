// Estrutura do app logado: menu lateral com ícones + barra superior (título, busca, idioma, notificações, usuário).
import {
  Bell,
  BriefcaseBusiness,
  Calculator,
  ChevronDown,
  LayoutDashboard,
  Languages,
  LogOut,
  Newspaper,
  Radar,
  Settings,
  ShieldCheck,
  Star,
  Siren,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useT } from '../i18n';
import { useApp } from '../lib/contexto';
import { ir } from '../lib/rota';
import { BuscaAtivo } from './BuscaAtivo';

export const MENU: { rota: string; rotulo: string; icone: LucideIcon }[] = [
  { rota: '/', rotulo: 'Painel', icone: LayoutDashboard },
  { rota: '/carteira', rotulo: 'Carteira', icone: BriefcaseBusiness },
  { rota: '/favoritos', rotulo: 'Favoritos', icone: Star },
  { rota: '/alertas', rotulo: 'Alertas', icone: Siren },
  { rota: '/calculadoras', rotulo: 'Calculadoras', icone: Calculator },
  { rota: '/noticias', rotulo: 'Notícias', icone: Newspaper },
  { rota: '/configuracoes', rotulo: 'Configurações', icone: Settings },
];

const TITULOS: Record<string, string> = {
  '/': 'Painel',
  '/carteira': 'Carteira',
  '/favoritos': 'Favoritos',
  '/alertas': 'Alertas de preço',
  '/calculadoras': 'Calculadoras',
  '/noticias': 'Notícias e tendências',
  '/notificacoes': 'Notificações',
  '/configuracoes': 'Configurações',
  '/admin': 'Administração',
};

/** B3: pregão regular de segunda a sexta, 10h às 18h (horário de Brasília). */
function statusB3(agora = new Date()): { aberta: boolean; texto: string } {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', hour12: false, hour: '2-digit', minute: '2-digit', weekday: 'short' })
      .formatToParts(agora)
      .map((x) => [x.type, x.value]),
  );
  const minutos = (Number(p.hour) % 24) * 60 + Number(p.minute);
  const util = !['Sat', 'Sun'].includes(p.weekday!);
  const aberta = util && minutos >= 600 && minutos < 1080;
  return { aberta, texto: aberta ? 'Pregão aberto · fecha às 18h' : 'Pregão fechado · abre às 10h em dia útil' };
}

function Iniciais({ nome }: { nome: string }) {
  const partes = nome.trim().split(/\s+/);
  const ini = ((partes[0]?.[0] ?? '') + (partes.length > 1 ? (partes.at(-1)?.[0] ?? '') : '')).toUpperCase();
  return <span className="avatar">{ini || '?'}</span>;
}

function MenuSuspenso({ aberto, fechar, children }: { aberto: boolean; fechar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && fechar();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', esc);
    };
  }, [aberto, fechar]);
  return aberto ? (
    <div className="suspenso" ref={ref} role="menu">
      {children}
    </div>
  ) : null;
}

export function Shell({ caminho, naoLidas, children }: { caminho: string; naoLidas: number; children: ReactNode }) {
  const t = useT();
  const { usuario, sair, config, salvarConfig } = useApp();
  const [menuUsuario, setMenuUsuario] = useState(false);
  const [menuIdioma, setMenuIdioma] = useState(false);
  const [b3, setB3] = useState(() => statusB3());
  useEffect(() => {
    const id = setInterval(() => setB3(statusB3()), 60_000);
    return () => clearInterval(id);
  }, []);

  const titulo = caminho.startsWith('/ativo/') ? t('Análise do ativo') : t(TITULOS[caminho] ?? 'Painel');
  const itens = usuario?.papel === 'admin' ? [...MENU, { rota: '/admin', rotulo: 'Administração', icone: ShieldCheck }] : MENU;

  return (
    <div className="app">
      <aside className="lateral">
        <a className="marca" href="#/">
          <span className="logo">
            <Radar size={20} strokeWidth={2.2} />
          </span>
          <span>Radar Invest</span>
        </a>
        <nav aria-label={t('Menu principal')}>
          {itens.map(({ rota, rotulo, icone: Icone }) => (
            <a
              key={rota}
              href={`#${rota}`}
              className={caminho === rota ? 'ativo' : ''}
              aria-current={caminho === rota ? 'page' : undefined}
            >
              <Icone size={19} strokeWidth={1.9} />
              <span>{t(rotulo)}</span>
            </a>
          ))}
        </nav>
        <div className="lateral-rodape">
          <div className={`status-b3 ${b3.aberta ? 'aberta' : ''}`}>
            <span className="ponto" />
            <div>
              <strong>B3</strong>
              <small>{t(b3.texto)}</small>
            </div>
          </div>
          <button className="sair" onClick={() => void sair()}>
            <LogOut size={18} />
            <span>{t('Sair')}</span>
          </button>
        </div>
      </aside>

      <div className="principal">
        <header className="barra">
          <h1>{titulo}</h1>
          <div className="barra-busca">
            <BuscaAtivo aoEscolher={(tk) => ir(`/ativo/${tk}`)} placeholder={t('Buscar ativo (ex.: PETR4, HGLG11)')} />
          </div>
          <div className="barra-acoes">
            <div className="ancora">
              <button className="botao-barra" onClick={() => setMenuIdioma((v) => !v)} aria-haspopup="menu" aria-expanded={menuIdioma}>
                <Languages size={18} />
                <span>{config.idioma === 'en' ? 'English' : 'Português'}</span>
                <ChevronDown size={15} />
              </button>
              <MenuSuspenso aberto={menuIdioma} fechar={() => setMenuIdioma(false)}>
                {(
                  [
                    ['pt', 'Português'],
                    ['en', 'English'],
                  ] as const
                ).map(([id, nome]) => (
                  <button
                    key={id}
                    role="menuitemradio"
                    aria-checked={config.idioma === id}
                    className={config.idioma === id ? 'marcado' : ''}
                    onClick={() => {
                      void salvarConfig({ idioma: id });
                      setMenuIdioma(false);
                    }}
                  >
                    {nome}
                  </button>
                ))}
              </MenuSuspenso>
            </div>
            <button className="botao-icone" onClick={() => ir('/notificacoes')} aria-label={t('Notificações')} title={t('Notificações')}>
              <Bell size={19} />
              {naoLidas > 0 && <span className="bolha">{naoLidas > 99 ? '99+' : naoLidas}</span>}
            </button>
            <div className="ancora">
              <button className="usuario" onClick={() => setMenuUsuario((v) => !v)} aria-haspopup="menu" aria-expanded={menuUsuario}>
                <Iniciais nome={usuario?.nome ?? ''} />
                <span className="usuario-texto">
                  <strong>{usuario?.nome}</strong>
                  <small>{usuario?.papel === 'admin' ? t('Administrador') : t('Investidor')}</small>
                </span>
                <ChevronDown size={15} />
              </button>
              <MenuSuspenso aberto={menuUsuario} fechar={() => setMenuUsuario(false)}>
                <button onClick={() => (ir('/configuracoes'), setMenuUsuario(false))}>
                  <Settings size={16} /> {t('Configurações')}
                </button>
                <button onClick={() => (ir('/notificacoes'), setMenuUsuario(false))}>
                  <Bell size={16} /> {t('Notificações')}
                </button>
                <button className="perigo" onClick={() => void sair()}>
                  <LogOut size={16} /> {t('Sair')}
                </button>
              </MenuSuspenso>
            </div>
          </div>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
