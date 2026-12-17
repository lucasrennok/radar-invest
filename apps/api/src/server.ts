import { carregarConfig } from './config.js';
import { conectarEmMemoria, conectarPostgres } from './db/client.js';
import { criarApp } from './app.js';
import { CONTA_DEMO, criarContaDemo } from './db/demo.js';
import { EleicaoLider, ID_INSTANCIA } from './lib/redis.js';

const config = carregarConfig();
// Sem DATABASE_URL (só fora de produção) usa um Postgres em memória: bom para testar o app rapidinho.
const pastaLocal = config.LOCAL_DATA_DIR === 'memoria' ? undefined : config.LOCAL_DATA_DIR;
const banco = config.DATABASE_URL
  ? conectarPostgres(config.DATABASE_URL, { ssl: config.DATABASE_SSL, max: config.DATABASE_POOL_MAX })
  : await conectarEmMemoria(pastaLocal);
await banco.migrar();

const { app, ctx, alertas, rotinas, redis } = await criarApp({ config, banco });
if (!config.DATABASE_URL) {
  app.log.warn(
    pastaLocal
      ? `Sem DATABASE_URL: usando banco local em "${pastaLocal}" (só para desenvolvimento).`
      : 'Sem DATABASE_URL: banco em memória, os dados somem ao reiniciar.',
  );
}
if (config.DEMO_USER) {
  const criou = await criarContaDemo(ctx.db, ctx.cifra);
  app.log.warn(`Conta de teste ${criou ? 'criada' : 'disponível'}: ${CONTA_DEMO.email} / ${CONTA_DEMO.senha}`);
}
if (config.MARKET_PROVIDER === 'brapi' && !config.BRAPI_TOKEN)
  app.log.warn('Sem BRAPI_TOKEN: a brapi limita bastante as consultas sem token.');
const ligarJobs = () => {
  alertas.iniciar(config.ALERT_INTERVAL_SECONDS * 1000);
  rotinas.iniciar();
};
const desligarJobs = () => {
  alertas.parar();
  rotinas.parar();
};
// Com várias instâncias (Redis), só a líder roda os jobs; sem Redis, esta instância roda tudo.
const lider =
  config.JOBS_ENABLED && redis
    ? new EleicaoLider(redis.cmd, {
        assumir: () => {
          app.log.info({ instancia: ID_INSTANCIA }, 'esta instância assumiu os jobs');
          ligarJobs();
        },
        perder: () => {
          app.log.warn({ instancia: ID_INSTANCIA }, 'esta instância deixou de rodar os jobs');
          desligarJobs();
        },
      })
    : undefined;
if (lider) await lider.iniciar();
else if (config.JOBS_ENABLED) ligarJobs();
if (redis) app.log.info({ instancia: ID_INSTANCIA }, 'modo várias instâncias (Redis)');

let encerrando = false;
async function encerrar(sinal: string) {
  if (encerrando) return;
  encerrando = true;
  app.log.info({ sinal }, 'encerrando');
  if (lider) await lider.parar();
  desligarJobs();
  const forcar = setTimeout(() => process.exit(1), 10_000);
  forcar.unref();
  await app.close();
  await banco.fechar();
  await redis?.fechar();
  process.exit(0);
}
process.on('SIGTERM', () => void encerrar('SIGTERM'));
process.on('SIGINT', () => void encerrar('SIGINT'));

await app.listen({ port: config.PORT, host: config.HOST });
