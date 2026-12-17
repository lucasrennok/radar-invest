// Redis é opcional: só entra quando REDIS_URL está definido (várias instâncias da API atrás de um balanceador).
// Sem ele, tudo funciona em memória numa instância só, que é o modo padrão.
import { randomBytes } from 'node:crypto';
import { Redis } from 'ioredis';

export interface ConexaoRedis {
  /** Comandos normais (tickets, limite de requisições, liderança). */
  cmd: Redis;
  /** Conexão só para ouvir o canal (no modo subscribe o Redis não aceita outros comandos). */
  sub: Redis;
  fechar: () => Promise<void>;
}

export function conectarRedis(url: string): ConexaoRedis {
  const opcoes = { maxRetriesPerRequest: 3, enableAutoPipelining: true, lazyConnect: false };
  const cmd = new Redis(url, opcoes);
  const sub = new Redis(url, opcoes);
  return {
    cmd,
    sub,
    fechar: async () => {
      await Promise.allSettled([cmd.quit(), sub.quit()]);
    },
  };
}

/** Identificador desta instância (aparece no /admin e na liderança). */
export const ID_INSTANCIA = `${process.env.HOSTNAME ?? 'api'}-${randomBytes(4).toString('hex')}`;

// Renova só se a chave ainda for desta instância (outra pode ter assumido depois de uma pausa longa).
const RENOVAR = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], ARGV[2]) else return 0 end`;
const LIBERAR = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end`;

/**
 * Eleição de líder: só uma instância roda os jobs (verificação de alertas e rotinas diárias),
 * senão cada alerta dispararia uma vez por instância. Se o líder cair, outra assume em até `validadeMs`.
 */
export class EleicaoLider {
  private timer?: NodeJS.Timeout;
  private lider = false;

  constructor(
    private readonly redis: Redis,
    private readonly ao: { assumir: () => void; perder: () => void },
    private readonly chave = 'radar:lider:jobs',
    private readonly validadeMs = 30_000,
    private readonly id = ID_INSTANCIA,
  ) {}

  get souLider(): boolean {
    return this.lider;
  }

  async iniciar(): Promise<void> {
    await this.tentar();
    this.timer = setInterval(() => void this.tentar(), Math.floor(this.validadeMs / 3));
    this.timer.unref();
  }

  async parar(): Promise<void> {
    clearInterval(this.timer);
    if (this.lider) {
      this.mudar(false);
      await this.redis.eval(LIBERAR, 1, this.chave, this.id).catch(() => undefined);
    }
  }

  async tentar(): Promise<boolean> {
    try {
      const ok = this.lider
        ? (await this.redis.eval(RENOVAR, 1, this.chave, this.id, String(this.validadeMs))) === 1
        : (await this.redis.set(this.chave, this.id, 'PX', this.validadeMs, 'NX')) === 'OK';
      this.mudar(ok);
    } catch {
      // Sem Redis não dá para garantir que só esta instância é líder: para os jobs até voltar.
      this.mudar(false);
    }
    return this.lider;
  }

  private mudar(agora: boolean) {
    if (agora === this.lider) return;
    this.lider = agora;
    if (agora) this.ao.assumir();
    else this.ao.perder();
  }
}
