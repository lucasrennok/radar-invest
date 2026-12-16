import { hash, verify } from '@node-rs/argon2';

// Argon2id com parâmetros da recomendação do OWASP (19 MiB, 2 iterações).
const OPCOES = { memoryCost: 19456, timeCost: 2, parallelism: 1 } as const;

// Hash de uma senha aleatória, usado para gastar o mesmo tempo quando o e-mail não existe
// (assim o tempo de resposta não revela quais e-mails têm conta).
let hashFalso: Promise<string> | null = null;

export function gerarHashSenha(senha: string): Promise<string> {
  return hash(senha, OPCOES);
}

export async function conferirSenha(hashGuardado: string | null, senha: string): Promise<boolean> {
  if (!hashGuardado) {
    hashFalso ??= hash('senha-que-ninguem-usa-0000', OPCOES);
    await verify(await hashFalso, senha).catch(() => false);
    return false;
  }
  return verify(hashGuardado, senha).catch(() => false);
}
