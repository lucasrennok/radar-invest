import type { Usuario } from '@radar/shared';
import type { usuarios } from '../db/schema.js';

export function usuarioPublico(u: typeof usuarios.$inferSelect): Usuario {
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    papel: u.papel,
    criadoEm: u.criadoEm.toISOString(),
    preferencias: (u.preferencias ?? {}) as Usuario['preferencias'],
  };
}
