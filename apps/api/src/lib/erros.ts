export class ErroApi extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
  }
}

export const naoAutorizado = (msg = 'Faça login para continuar.') => new ErroApi(401, 'NAO_AUTORIZADO', msg);
export const proibido = (msg = 'Você não tem permissão para isso.') => new ErroApi(403, 'PROIBIDO', msg);
export const naoEncontrado = (msg = 'Não encontrado.') => new ErroApi(404, 'NAO_ENCONTRADO', msg);
export const conflito = (msg: string) => new ErroApi(409, 'CONFLITO', msg);
export const invalido = (msg: string) => new ErroApi(400, 'INVALIDO', msg);
export const indisponivel = (msg = 'Serviço de dados indisponível no momento. Tente de novo em instantes.') =>
  new ErroApi(503, 'INDISPONIVEL', msg);
