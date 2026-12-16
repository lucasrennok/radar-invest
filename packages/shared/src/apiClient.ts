import type { ResumoCarteira } from './calc/carteira.js';
import type { AjustePosicao, Cadastro, Login, NovoAlerta, NovoFavorito, OperacaoCarteira, Preferencias } from './schemas.js';
import type {
  Alerta,
  Cotacao,
  Favorito,
  Fundamentos,
  IndicadorEconomico,
  Noticia,
  Notificacao,
  Paginado,
  PontoHistorico,
  Posicao,
  Tokens,
  Usuario,
} from './types.js';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    message: string,
  ) {
    super(message);
  }
}

export interface OpcoesCliente {
  baseUrl: string;
  /** Onde o app guarda os tokens (SecureStore no celular, safeStorage no desktop). */
  lerTokens: () => Promise<Tokens | null>;
  salvarTokens: (tokens: Tokens | null) => Promise<void>;
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** Chamado quando a sessão acaba de vez (refresh recusado): o app volta para a tela de login. */
  aoExpirarSessao?: () => void;
}

/** Cliente da API usado pelo app desktop e pelo celular. Renova o token sozinho quando expira. */
export class RadarApi {
  private renovando: Promise<Tokens | null> | null = null;

  constructor(private readonly opcoes: OpcoesCliente) {}

  get baseUrl(): string {
    return this.opcoes.baseUrl.replace(/\/+$/, '');
  }

  private async chamar<T>(metodo: string, caminho: string, corpo?: unknown, autenticado = true, tentar = true): Promise<T> {
    const tokens = autenticado ? await this.opcoes.lerTokens() : null;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (corpo !== undefined) headers['Content-Type'] = 'application/json';
    if (tokens) headers.Authorization = `Bearer ${tokens.accessToken}`;
    const resposta = await (this.opcoes.fetch ?? fetch)(`${this.baseUrl}${caminho}`, {
      method: metodo,
      headers,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(this.opcoes.timeoutMs ?? 20000),
    });
    if (resposta.status === 401 && autenticado && tentar && tokens) {
      const novos = await this.renovar(tokens);
      if (novos) return this.chamar<T>(metodo, caminho, corpo, autenticado, false);
    }
    if (resposta.status === 204) return undefined as T;
    const dados = (await resposta.json().catch(() => ({}))) as { erro?: string; mensagem?: string };
    if (!resposta.ok) {
      throw new ApiError(resposta.status, dados.erro ?? 'ERRO', dados.mensagem ?? `Erro ${resposta.status}`);
    }
    return dados as T;
  }

  private renovar(tokens: Tokens): Promise<Tokens | null> {
    this.renovando ??= (async () => {
      try {
        const novos = await this.chamar<Tokens>('POST', '/auth/refresh', { refreshToken: tokens.refreshToken }, false, false);
        await this.opcoes.salvarTokens(novos);
        return novos;
      } catch (erro) {
        // Só derruba a sessão se o servidor recusou; falha de rede mantém o login para tentar de novo.
        if (erro instanceof ApiError && erro.status === 401) {
          await this.opcoes.salvarTokens(null);
          this.opcoes.aoExpirarSessao?.();
        }
        return null;
      } finally {
        this.renovando = null;
      }
    })();
    return this.renovando;
  }

  // ---------- conta
  async cadastrar(dados: Cadastro): Promise<Usuario> {
    return this.chamar('POST', '/auth/register', dados, false);
  }
  async entrar(dados: Login): Promise<Tokens> {
    const tokens = await this.chamar<Tokens>('POST', '/auth/login', dados, false);
    await this.opcoes.salvarTokens(tokens);
    return tokens;
  }
  async sair(): Promise<void> {
    const tokens = await this.opcoes.lerTokens();
    if (tokens) await this.chamar('POST', '/auth/logout', { refreshToken: tokens.refreshToken }).catch(() => undefined);
    await this.opcoes.salvarTokens(null);
  }
  eu(): Promise<Usuario> {
    return this.chamar('GET', '/me');
  }
  salvarPreferencias(p: Preferencias): Promise<Usuario> {
    return this.chamar('PATCH', '/me/preferences', p);
  }
  trocarSenha(senhaAtual: string, novaSenha: string): Promise<void> {
    return this.chamar('POST', '/me/password', { senhaAtual, novaSenha });
  }
  exportarDados(): Promise<unknown> {
    return this.chamar('GET', '/me/export');
  }
  async excluirConta(senha: string): Promise<void> {
    await this.chamar('DELETE', '/me', { senha });
    await this.opcoes.salvarTokens(null);
  }
  registrarDispositivo(d: { plataforma: 'android' | 'ios' | 'desktop'; pushToken?: string; nome?: string }) {
    return this.chamar<{ id: string }>('POST', '/devices', d);
  }

  // ---------- favoritos e alertas
  favoritos(): Promise<Favorito[]> {
    return this.chamar('GET', '/favorites');
  }
  adicionarFavorito(f: NovoFavorito): Promise<Favorito> {
    return this.chamar('POST', '/favorites', f);
  }
  removerFavorito(id: string): Promise<void> {
    return this.chamar('DELETE', `/favorites/${encodeURIComponent(id)}`);
  }
  alertas(): Promise<Alerta[]> {
    return this.chamar('GET', '/alerts');
  }
  criarAlerta(a: NovoAlerta): Promise<Alerta> {
    return this.chamar('POST', '/alerts', a);
  }
  atualizarAlerta(id: string, a: Partial<Pick<Alerta, 'valor' | 'repetir' | 'ativo'>>): Promise<Alerta> {
    return this.chamar('PATCH', `/alerts/${encodeURIComponent(id)}`, a);
  }
  removerAlerta(id: string): Promise<void> {
    return this.chamar('DELETE', `/alerts/${encodeURIComponent(id)}`);
  }
  notificacoes(pagina = 1): Promise<Paginado<Notificacao> & { naoLidas: number }> {
    return this.chamar('GET', `/notifications?page=${pagina}`);
  }
  marcarLidas(ids?: string[]): Promise<void> {
    return this.chamar('POST', '/notifications/read', { ids });
  }

  // ---------- mercado
  cotacoes(tickers: string[]): Promise<Cotacao[]> {
    return this.chamar('GET', `/market/quotes?tickers=${encodeURIComponent(tickers.join(','))}`);
  }
  historico(ticker: string, periodo: '1mo' | '3mo' | '6mo' | '1y' | '2y' | '5y' = '1y'): Promise<PontoHistorico[]> {
    return this.chamar('GET', `/market/history/${encodeURIComponent(ticker)}?range=${periodo}`);
  }
  analise(ticker: string): Promise<{ cotacao: Cotacao; fundamentos: Fundamentos | null; tecnico: unknown; indicadores: unknown }> {
    return this.chamar('GET', `/market/analysis/${encodeURIComponent(ticker)}`);
  }
  buscar(termo: string): Promise<{ ticker: string; nome: string; tipo: string }[]> {
    return this.chamar('GET', `/market/search?q=${encodeURIComponent(termo)}`);
  }
  indicadores(): Promise<IndicadorEconomico[]> {
    return this.chamar('GET', '/market/indicators');
  }
  noticias(ticker?: string): Promise<{ noticias: Noticia[]; tendencias: { termo: string; vezes: number }[] }> {
    return this.chamar('GET', `/news${ticker ? `?ticker=${encodeURIComponent(ticker)}` : ''}`);
  }

  visaoGeral(): Promise<{ indices: Cotacao[]; indicadores: IndicadorEconomico[]; altas: Cotacao[]; baixas: Cotacao[]; fonte: string }> {
    return this.chamar('GET', '/market/overview');
  }
  atualizarNotaFavorito(id: string, nota: string | null): Promise<Favorito> {
    return this.chamar('PATCH', `/favorites/${encodeURIComponent(id)}`, { nota });
  }
  sairDeTodos(): Promise<void> {
    return this.chamar('POST', '/auth/logout-all');
  }
  sessoes(): Promise<{ id: string; dispositivo: string | null; criadoEm: string; expiraEm: string }[]> {
    return this.chamar('GET', '/me/sessions');
  }

  /** Apaga favoritos, carteira, alertas, notificações e preferências; a conta continua. */
  apagarMeusDados(senha: string): Promise<void> {
    return this.chamar('DELETE', '/me/data', { senha });
  }

  // ---------- carteira
  carteira(): Promise<{ posicoes: Posicao[]; resumo: ResumoCarteira; aviso: string }> {
    return this.chamar('GET', '/portfolio');
  }
  registrarCompra(op: OperacaoCarteira): Promise<Posicao> {
    return this.chamar('POST', '/portfolio', op);
  }
  ajustarPosicao(id: string, dados: AjustePosicao): Promise<Posicao | undefined> {
    return this.chamar('PATCH', `/portfolio/${encodeURIComponent(id)}`, dados);
  }
  removerPosicao(id: string): Promise<void> {
    return this.chamar('DELETE', `/portfolio/${encodeURIComponent(id)}`);
  }

  /** Rotas do administrador (a API recusa com 403 para quem não é admin). */
  readonly admin = {
    estatisticas: () =>
      this.chamar<{ usuarios: number; favoritos: number; alertasAtivos: number; eventos24h: number; conexoesTempoReal: number }>(
        'GET',
        '/admin/stats',
      ),
    usuarios: (pagina = 1) => this.chamar<unknown[]>('GET', `/admin/users?page=${pagina}`),
    alterarUsuario: (id: string, dados: { desativado?: boolean; papel?: 'admin' | 'usuario' }) =>
      this.chamar<{ ok: true }>('PATCH', `/admin/users/${encodeURIComponent(id)}`, dados),
    limparCache: () => this.chamar<{ ok: true }>('POST', '/admin/cache/clear'),
  };

  /** URL do WebSocket de notificações em tempo real, já com um ticket de uso único (vale 30 s). */
  async urlTempoReal(): Promise<string> {
    const { ticket } = await this.chamar<{ ticket: string }>('POST', '/ws/ticket');
    return `${this.baseUrl.replace(/^http/, 'ws')}/ws?ticket=${encodeURIComponent(ticket)}`;
  }
}
