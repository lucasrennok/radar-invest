// Troca da chave de cifra (ENCRYPTION_KEY) sem perder dados.
// 1) Gere uma chave nova; 2) ENCRYPTION_KEY=nova e ENCRYPTION_KEY_PREVIOUS=antiga no .env;
// 3) rode: node dist/db/rotacionarChave.js  (ou npm run db:rotate-key -w apps/api)
// 4) depois de terminar, remova ENCRYPTION_KEY_PREVIOUS.
import { eq, isNotNull } from 'drizzle-orm';
import { Cifra } from '../lib/cifra.js';
import { conectarPostgres } from './client.js';
import { dispositivos, favoritos } from './schema.js';

const { DATABASE_URL, ENCRYPTION_KEY, ENCRYPTION_KEY_PREVIOUS } = process.env;
if (!DATABASE_URL || !ENCRYPTION_KEY || !ENCRYPTION_KEY_PREVIOUS) {
  console.error('Defina DATABASE_URL, ENCRYPTION_KEY (nova) e ENCRYPTION_KEY_PREVIOUS (antiga).');
  process.exit(1);
}

const cifra = new Cifra(ENCRYPTION_KEY, ENCRYPTION_KEY_PREVIOUS);
const { db, fechar } = conectarPostgres(DATABASE_URL);
let notas = 0;
let tokens = 0;
try {
  await db.transaction(async (tx) => {
    for (const f of await tx.select().from(favoritos).where(isNotNull(favoritos.notaCifrada))) {
      await tx
        .update(favoritos)
        .set({ notaCifrada: cifra.cifrar(cifra.decifrar(f.notaCifrada!)) })
        .where(eq(favoritos.id, f.id));
      notas++;
    }
    for (const d of await tx.select().from(dispositivos).where(isNotNull(dispositivos.pushTokenCifrado))) {
      const token = cifra.decifrar(d.pushTokenCifrado!);
      await tx
        .update(dispositivos)
        .set({ pushTokenCifrado: cifra.cifrar(token), pushTokenHash: cifra.hashBusca(token) })
        .where(eq(dispositivos.id, d.id));
      tokens++;
    }
  });
  console.log(`Pronto: ${notas} nota(s) e ${tokens} token(s) de push recifrados com a chave nova.`);
} finally {
  await fechar();
}
