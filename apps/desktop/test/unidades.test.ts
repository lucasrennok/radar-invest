import { describe, expect, it } from 'vitest';
import { validarServidor } from '../electron/servidor';
import { lerNumero } from '../src/lib/hooks';

describe('lerNumero', () => {
  it('entende o formato brasileiro e o americano', () => {
    expect(lerNumero('1.234,56')).toBe(1234.56);
    expect(lerNumero('1234.56')).toBe(1234.56);
    expect(lerNumero(' 10 000 ')).toBe(10000);
    expect(lerNumero('13,5')).toBe(13.5);
    expect(lerNumero('abc')).toBeNaN();
  });
});

describe('validarServidor', () => {
  it('aceita https e http só em localhost', () => {
    expect(validarServidor('https://api.exemplo.com/caminho')).toBe('https://api.exemplo.com');
    expect(validarServidor('http://localhost:3333')).toBe('http://localhost:3333');
    expect(() => validarServidor('http://api.exemplo.com')).toThrow(/https/);
    expect(() => validarServidor('javascript:alert(1)')).toThrow();
    expect(() => validarServidor('não é url')).toThrow();
  });
});

import { configPadrao, mesclarConfig } from '../electron/configLocal';
describe('config local', () => {
  it('aceita só campos e valores conhecidos', () => {
    const c = mesclarConfig(configPadrao, {
      idioma: 'en',
      modo: 'claro',
      tema: 'aurora',
      minimizarNaBandeja: false,
      admin: true,
      tema2: 'x',
    });
    expect(c).toMatchObject({ idioma: 'en', modo: 'claro', tema: 'aurora', minimizarNaBandeja: false });
    expect(c).not.toHaveProperty('admin');
    expect(mesclarConfig(configPadrao, { idioma: 'fr', modo: 'roxo', tema: '../x', minimizarNaBandeja: 'sim' })).toEqual(configPadrao);
    expect(() => mesclarConfig(configPadrao, { servidor: 'http://site-qualquer.com' })).toThrow(/https/);
    expect(mesclarConfig(configPadrao, null)).toEqual(configPadrao);
  });
});
