// Configuração local do app (fica no PC). Só aceita campos e valores conhecidos vindos da tela.
import { validarServidor } from './servidor';

export const idiomas = ['pt', 'en'] as const;
export const modos = ['escuro', 'claro', 'sistema'] as const;
export const temas = ['radar', 'terminal', 'aurora', 'areia', 'oceano'] as const;

export interface ConfigLocal {
  servidor: string;
  minimizarNaBandeja: boolean;
  iniciarComWindows: boolean;
  notificacoesNativas: boolean;
  idioma: (typeof idiomas)[number];
  modo: (typeof modos)[number];
  tema: (typeof temas)[number];
}

export const configPadrao: ConfigLocal = {
  servidor: 'http://127.0.0.1:3333',
  minimizarNaBandeja: true,
  iniciarComWindows: false,
  notificacoesNativas: true,
  idioma: 'pt',
  modo: 'escuro',
  tema: 'radar',
};

/** Junta a config atual com a alteração pedida, descartando o que não for válido. */
export function mesclarConfig(atual: ConfigLocal, parcial: unknown): ConfigLocal {
  const p = (parcial && typeof parcial === 'object' ? parcial : {}) as Record<string, unknown>;
  const nova: ConfigLocal = { ...atual };
  for (const chave of ['minimizarNaBandeja', 'iniciarComWindows', 'notificacoesNativas'] as const) {
    if (typeof p[chave] === 'boolean') nova[chave] = p[chave];
  }
  if (idiomas.includes(p.idioma as never)) nova.idioma = p.idioma as ConfigLocal['idioma'];
  if (modos.includes(p.modo as never)) nova.modo = p.modo as ConfigLocal['modo'];
  if (temas.includes(p.tema as never)) nova.tema = p.tema as ConfigLocal['tema'];
  if (typeof p.servidor === 'string') nova.servidor = validarServidor(p.servidor);
  return nova;
}
