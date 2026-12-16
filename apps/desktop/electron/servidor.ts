/** Só aceita HTTPS, ou HTTP em localhost: o token nunca trafega aberto pela rede. Devolve só a origem. */
export function validarServidor(url: string): string {
  const u = new URL(url.trim());
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
  // Fora da máquina local, só HTTPS: o token nunca trafega aberto pela rede.
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) throw new Error('Use https:// (http só para localhost).');
  return u.origin;
}
