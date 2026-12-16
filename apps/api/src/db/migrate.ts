// Aplica as migrações pendentes no banco de DATABASE_URL.
import { conectarPostgres } from './client.js';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Defina DATABASE_URL.');
  process.exit(1);
}
const conexao = conectarPostgres(url);
try {
  await conexao.migrar();
  console.log('Migrações aplicadas.');
} finally {
  await conexao.fechar();
}
