// Prepara o ambiente de desenvolvimento: confere o Node, cria apps/api/.env com chaves novas e compila o shared.
// Uso: npm install  →  npm run setup
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';

const [maior, menor] = process.versions.node.split('.').map(Number);
if (maior < 22 || (maior === 22 && menor < 12)) {
  console.error(`Node ${process.versions.node} é antigo. Instale o Node 22.12 ou mais novo.`);
  process.exit(1);
}

const env = 'apps/api/.env';
if (existsSync(env)) {
  console.log(`✔ ${env} já existe (não mexi).`);
} else {
  copyFileSync('apps/api/.env.example', env);
  const conteudo = readFileSync(env, 'utf8')
    .replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${randomBytes(48).toString('base64url')}`)
    .replace(/^ENCRYPTION_KEY=.*$/m, `ENCRYPTION_KEY=${randomBytes(32).toString('base64')}`);
  writeFileSync(env, conteudo, { mode: 0o600 });
  console.log(`✔ ${env} criado com chaves novas.`);
}

console.log('… compilando o pacote compartilhado');
execSync('npm run build -w packages/shared', { stdio: 'inherit', shell: true });
console.log('\n✔ Pronto! Rode:  npm run dev');
console.log('  Conta de teste: teste@radar.dev / RadarTeste2026');
