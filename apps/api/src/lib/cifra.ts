// Cifra de dados sensíveis guardados no banco (notas, tokens de push) com AES-256-GCM.
// Formato: v1.<iv>.<tag>.<texto cifrado>, tudo em base64url. Aceita uma chave anterior para troca de chave.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export class Cifra {
  private readonly chave: Buffer;
  private readonly anterior: Buffer | null;
  /** Chave separada para o HMAC de busca (derivada da principal), para não reusar a mesma chave em dois algoritmos. */
  private readonly chaveBusca: Buffer;

  constructor(chaveBase64: string, anteriorBase64?: string) {
    this.chave = Buffer.from(chaveBase64, 'base64');
    if (this.chave.length !== 32) throw new Error('A chave de cifra precisa ter 32 bytes.');
    this.anterior = anteriorBase64 ? Buffer.from(anteriorBase64, 'base64') : null;
    this.chaveBusca = createHmac('sha256', this.chave).update('radar-invest/hash-de-busca/v1').digest();
  }

  cifrar(texto: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.chave, iv);
    const dados = Buffer.concat([cipher.update(texto, 'utf8'), cipher.final()]);
    return ['v1', iv, cipher.getAuthTag(), dados].map((p) => (typeof p === 'string' ? p : p.toString('base64url'))).join('.');
  }

  decifrar(pacote: string): string {
    const partes = pacote.split('.');
    if (partes.length !== 4 || partes[0] !== 'v1') throw new Error('Formato de dado cifrado inválido.');
    const [, iv, tag, dados] = partes.map((p, i) => (i === 0 ? p : Buffer.from(p, 'base64url'))) as [string, Buffer, Buffer, Buffer];
    for (const chave of [this.chave, this.anterior]) {
      if (!chave) continue;
      try {
        const decipher = createDecipheriv('aes-256-gcm', chave, iv);
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(dados), decipher.final()]).toString('utf8');
      } catch {
        // tenta a próxima chave
      }
    }
    throw new Error('Não foi possível decifrar (chave errada ou dado adulterado).');
  }

  /** Hash determinístico com chave (HMAC), para buscar um valor cifrado sem decifrar tudo. */
  hashBusca(texto: string): string {
    return createHmac('sha256', this.chaveBusca).update(texto).digest('base64url');
  }
}

export function sha256(texto: string): string {
  return createHash('sha256').update(texto).digest('base64url');
}

export function iguaisSemVazarTempo(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
