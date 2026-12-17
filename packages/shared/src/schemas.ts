import { z } from 'zod';

/** Código de negociação da B3 (PETR4, HGLG11, BOVA11, AAPL34) ou índice (^BVSP, IFIX). */
export const tickerSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^(\^?[A-Z]{3,6}|[A-Z]{4}\d{1,2}[A-Z]?)$/, 'Código de ativo inválido (ex.: PETR4, HGLG11).');

export const emailSchema = z.string().trim().toLowerCase().max(200).pipe(z.email('E-mail inválido.'));

export const senhaSchema = z
  .string()
  .min(10, 'A senha precisa ter pelo menos 10 caracteres.')
  .max(200, 'Senha longa demais.')
  .refine((s) => /[a-zA-Z]/.test(s) && /\d/.test(s), 'Use letras e números na senha.');

export const cadastroSchema = z.object({
  nome: z.string().trim().min(2).max(80),
  email: emailSchema,
  senha: senhaSchema,
  /** Aceite dos Termos de uso e da Política de privacidade (registrado na auditoria com a versão). */
  aceiteTermos: z.boolean().optional(),
});

/** Versão vigente dos documentos legais (data da última atualização). */
export const VERSAO_DOCUMENTOS_LEGAIS = '2026-12-16';

export const loginSchema = z.object({
  email: emailSchema,
  senha: z.string().min(1).max(200),
  dispositivo: z.string().trim().max(80).optional(),
});

export const tiposAtivo = ['acao', 'fii', 'etf', 'bdr', 'indice'] as const;
export type TipoAtivo = (typeof tiposAtivo)[number];

export const favoritoSchema = z.object({
  ticker: tickerSchema,
  tipo: z.enum(tiposAtivo).default('acao'),
  nota: z.string().trim().max(500).optional(),
});

/** Compra (soma ao preço médio) ou ajuste direto da posição. */
export const operacaoCarteiraSchema = z.object({
  ticker: tickerSchema,
  tipo: z.enum(tiposAtivo).default('acao'),
  quantidade: z.number().positive('A quantidade precisa ser maior que zero.').max(1e9),
  preco: z.number().positive('O preço precisa ser maior que zero.').max(1e7),
  /** Rendimento anual esperado (DY), em fração: 0.1 = 10%. Opcional, para estimar a renda passiva. */
  dividendYield: z.number().min(0).max(1).optional(),
});

export const ajustePosicaoSchema = z
  .object({
    quantidade: z.number().positive().max(1e9).optional(),
    precoMedio: z.number().positive().max(1e7).optional(),
    dividendYield: z.number().min(0).max(1).nullable().optional(),
    /** Venda: tira quantidade sem mudar o preço médio. */
    vender: z.number().positive().max(1e9).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, 'Nada para alterar.');

export const condicoesAlerta = ['preco_acima', 'preco_abaixo', 'variacao_dia_acima', 'variacao_dia_abaixo'] as const;
export type CondicaoAlerta = (typeof condicoesAlerta)[number];

export const alertaSchema = z
  .object({
    ticker: tickerSchema,
    condicao: z.enum(condicoesAlerta),
    /** Preço em reais para preco_*; percentual (5 = 5%) para variacao_*. */
    valor: z.number().finite(),
    repetir: z.boolean().default(false),
    ativo: z.boolean().default(true),
  })
  .refine((a) => (a.condicao.startsWith('preco') ? a.valor > 0 : Math.abs(a.valor) <= 100), {
    message: 'Valor do alerta fora do intervalo permitido.',
    path: ['valor'],
  });

export const atualizarAlertaSchema = z.object({
  valor: z.number().finite().optional(),
  repetir: z.boolean().optional(),
  ativo: z.boolean().optional(),
});

export const dispositivoSchema = z.object({
  plataforma: z.enum(['android', 'ios', 'desktop']),
  pushToken: z
    .string()
    .trim()
    .max(300)
    .regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/, 'Token de push inválido.')
    .optional(),
  nome: z.string().trim().max(80).optional(),
});

export const preferenciasSchema = z.object({
  notificarPush: z.boolean().optional(),
  notificarDesktop: z.boolean().optional(),
  resumoDiario: z.boolean().optional(),
  tema: z.enum(['claro', 'escuro', 'sistema']).optional(),
});

export type Cadastro = z.infer<typeof cadastroSchema>;
export type Login = z.infer<typeof loginSchema>;
export type NovoFavorito = z.input<typeof favoritoSchema>;
export type OperacaoCarteira = z.input<typeof operacaoCarteiraSchema>;
export type AjustePosicao = z.input<typeof ajustePosicaoSchema>;
export type NovoAlerta = z.input<typeof alertaSchema>;
export type Preferencias = z.infer<typeof preferenciasSchema>;
