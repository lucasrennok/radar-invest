// Envio de push para o app do celular pelo serviço do Expo.
export interface MensagemPush {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export interface EnviadorPush {
  /** Envia e devolve os tokens que não existem mais (para apagar do banco). */
  enviar(mensagens: MensagemPush[]): Promise<string[]>;
}

export class EnviadorExpo implements EnviadorPush {
  constructor(
    private readonly accessToken: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async enviar(mensagens: MensagemPush[]): Promise<string[]> {
    const invalidos: string[] = [];
    for (let i = 0; i < mensagens.length; i += 100) {
      const lote = mensagens.slice(i, i + 100).map((m) => ({ ...m, sound: 'default', priority: 'high' }));
      const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
      if (this.accessToken) headers.Authorization = `Bearer ${this.accessToken}`;
      const resposta = await this.fetcher('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers,
        body: JSON.stringify(lote),
        signal: AbortSignal.timeout(15000),
      });
      if (!resposta.ok) throw new Error(`Expo push HTTP ${resposta.status}`);
      const json = (await resposta.json()) as { data?: { status: string; details?: { error?: string } }[] };
      json.data?.forEach((r, j) => {
        if (r.status === 'error' && r.details?.error === 'DeviceNotRegistered') invalidos.push(lote[j]!.to);
      });
    }
    return invalidos;
  }
}

/** Enviador que só guarda as mensagens (testes e ambiente sem push). */
export class EnviadorMemoria implements EnviadorPush {
  readonly enviadas: MensagemPush[] = [];
  async enviar(mensagens: MensagemPush[]): Promise<string[]> {
    this.enviadas.push(...mensagens);
    return [];
  }
}
