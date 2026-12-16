/** Cache em memória com validade. Guarda o último valor bom para servir se a fonte cair. */
export class CacheTtl<T> {
  private readonly itens = new Map<string, { valor: T; expira: number }>();
  private readonly pendentes = new Map<string, Promise<T>>();

  constructor(
    private readonly ttlMs: number,
    private readonly maximo = 2000,
  ) {}

  get(chave: string): T | undefined {
    const item = this.itens.get(chave);
    return item && item.expira > Date.now() ? item.valor : undefined;
  }

  /** Valor mesmo vencido (para usar quando a fonte falhar). */
  antigo(chave: string): T | undefined {
    return this.itens.get(chave)?.valor;
  }

  set(chave: string, valor: T): void {
    if (this.itens.size >= this.maximo) {
      const primeira = this.itens.keys().next().value;
      if (primeira !== undefined) this.itens.delete(primeira);
    }
    this.itens.set(chave, { valor, expira: Date.now() + this.ttlMs });
  }

  limpar(): void {
    this.itens.clear();
  }

  /** Busca com cache; chamadas simultâneas para a mesma chave compartilham a mesma busca. */
  async obter(chave: string, buscar: () => Promise<T>): Promise<T> {
    const hit = this.get(chave);
    if (hit !== undefined) return hit;
    const pendente = this.pendentes.get(chave);
    if (pendente) return pendente;
    const promessa = buscar()
      .then((valor) => {
        this.set(chave, valor);
        return valor;
      })
      .catch((erro) => {
        const velho = this.antigo(chave);
        if (velho !== undefined) return velho;
        throw erro;
      })
      .finally(() => this.pendentes.delete(chave));
    this.pendentes.set(chave, promessa);
    return promessa;
  }
}
