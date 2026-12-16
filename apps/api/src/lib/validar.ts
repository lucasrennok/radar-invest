import type { z } from 'zod';
import { invalido } from './erros.js';

/** Valida a entrada com o schema e devolve uma mensagem amigável no primeiro problema. */
export function validar<S extends z.ZodType>(schema: S, dados: unknown): z.infer<S> {
  const r = schema.safeParse(dados);
  if (!r.success) {
    const problema = r.error.issues[0];
    const campo = problema?.path.length ? `${problema.path.join('.')}: ` : '';
    throw invalido(`${campo}${problema?.message ?? 'Dados inválidos.'}`);
  }
  return r.data;
}
