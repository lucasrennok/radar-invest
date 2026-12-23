// Prepara o ambiente de desenvolvimento: confere o Node, cria apps/api/.env com chaves novas e compila o shared.
// Uso: npm install  →  npm run setup
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const [maior, menor] = process.versions.node.split('.').map(Number);
if (maior < 22 || (maior === 22 && menor < 12)) {
  console.error(`Node ${process.versions.node} é antigo. Instale o Node 22.12 ou mais novo.`);
  process.exit(1);
}

const env = 'apps/api/.env';
const conteudo = readFileSync('apps/api/.env.example', 'utf8')
  .replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${randomBytes(48).toString('base64url')}`)
  .replace(/^ENCRYPTION_KEY=.*$/m, `ENCRYPTION_KEY=${randomBytes(32).toString('base64')}`);
try {
  // "wx" cria o arquivo só se ele não existir e já com permissão restrita
  writeFileSync(env, conteudo, { mode: 0o600, flag: 'wx' });
  console.log(`✔ ${env} criado com chaves novas.`);
} catch (erro) {
  if (erro.code !== 'EEXIST') throw erro;
  console.log(`✔ ${env} já existe (não mexi).`);
}

console.log('… compilando o pacote compartilhado');
execSync('npm run build -w packages/shared', { stdio: 'inherit', shell: true });
console.log('\n✔ Pronto! Rode:  npm run dev');
console.log('  Conta de teste: teste@radar.dev / RadarTeste2026');
