// Conexão WebSocket no processo principal: as notificações chegam mesmo com a janela fechada (minimizada na bandeja).
export interface EventoTempoReal {
  tipo: string;
  dados: unknown;
}

export class ConexaoTempoReal {
  private ws: WebSocket | null = null;
  private pulso: NodeJS.Timeout | null = null;
  private encerrada = false;

  constructor(
    private readonly aoReceber: (e: EventoTempoReal) => void,
    private readonly aoCair: (codigo: number) => void,
  ) {}

  conectar(url: string): void {
    this.fechar();
    this.encerrada = false;
    const ws = new WebSocket(url);
    this.ws = ws;
    ws.onmessage = (m) => {
      try {
        const evento = JSON.parse(String(m.data)) as EventoTempoReal;
        if (typeof evento?.tipo === 'string') this.aoReceber(evento);
      } catch {
        /* mensagem inválida: ignora */
      }
    };
    ws.onopen = () => {
      this.pulso = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('ping'), 25_000);
    };
    ws.onclose = (e) => {
      if (this.pulso) clearInterval(this.pulso);
      if (this.ws === ws && !this.encerrada) this.aoCair(e.code);
    };
  }

  fechar(): void {
    this.encerrada = true;
    if (this.pulso) clearInterval(this.pulso);
    this.ws?.close();
    this.ws = null;
  }
}
