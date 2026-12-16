import { carregarConfig } from './config.js';
import { conectarEmMemoria, conectarPostgres } from './db/client.js';
import { criarApp } from './app.js';
import { CONTA_DEMO, criarContaDemo } from './db/demo.js';

const config = carregarConfig();
// Sem DATABASE_URL (só fora de produção) usa um Postgres em memória: bom para testar o app rapidinho.
const pastaLocal = config.LOCAL_DATA_DIR === 'memoria' ? undefined : config.LOCAL_DATA_DIR;
const banco = config.DATABASE_URL ? conectarPostgres(config.DATABASE_URL) : await conectarEmMemoria(pastaLocal);
await banco.migrar();

const { app, ctx, alertas, rotinas } = await criarApp({ config, banco });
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
if (config.JOBS_ENABLED) {
  alertas.iniciar(config.ALERT_INTERVAL_SECONDS * 1000);
  rotinas.iniciar();
}

let encerrando = false;
async function encerrar(sinal: string) {
  if (encerrando) return;
  encerrando = true;
  app.log.info({ sinal }, 'encerrando');
  alertas.parar();
  rotinas.parar();
  const forcar = setTimeout(() => process.exit(1), 10_000);
  forcar.unref();
  await app.close();
  await banco.fechar();
  process.exit(0);
}
process.on('SIGTERM', () => void encerrar('SIGTERM'));
process.on('SIGINT', () => void encerrar('SIGINT'));

await app.listen({ port: config.PORT, host: config.HOST });
