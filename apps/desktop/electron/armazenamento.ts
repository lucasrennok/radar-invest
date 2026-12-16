// Tudo que o app guarda no PC fica em userData. A sessão é cifrada pelo sistema (DPAPI no Windows) via safeStorage.
import { app, safeStorage } from 'electron';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { validarServidor } from './servidor';

export interface ConfigLocal {
  servidor: string;
  minimizarNaBandeja: boolean;
  iniciarComWindows: boolean;
  notificacoesNativas: boolean;
}

export const configPadrao: ConfigLocal = {
  servidor: 'http://127.0.0.1:3333',
  minimizarNaBandeja: true,
  iniciarComWindows: false,
  notificacoesNativas: true,
};

const pasta = () => app.getPath('userData');
const arquivoConfig = () => path.join(pasta(), 'config.json');
const arquivoSessao = () => path.join(pasta(), 'sessao.bin');

export function lerConfig(): ConfigLocal {
  try {
    const salvo = JSON.parse(readFileSync(arquivoConfig(), 'utf8')) as Partial<ConfigLocal>;
    return { ...configPadrao, ...salvo };
  } catch {
    return { ...configPadrao };
  }
}

export function salvarConfig(parcial: Partial<ConfigLocal>): ConfigLocal {
  const nova = { ...lerConfig(), ...parcial };
  nova.servidor = validarServidor(nova.servidor);
  mkdirSync(pasta(), { recursive: true });
  writeFileSync(arquivoConfig(), JSON.stringify(nova, null, 2), { mode: 0o600 });
  return nova;
}

export function lerSessao(): string | null {
  if (!existsSync(arquivoSessao()) || !safeStorage.isEncryptionAvailable()) return null;
  try {
    return safeStorage.decryptString(readFileSync(arquivoSessao()));
  } catch {
    return null;
  }
}

export function salvarSessao(dados: string | null): void {
  if (dados === null) {
    rmSync(arquivoSessao(), { force: true });
    return;
  }
  // Sem cifragem do sistema disponível, não grava o token em disco (fica só na memória).
  if (!safeStorage.isEncryptionAvailable()) return;
  mkdirSync(pasta(), { recursive: true });
  writeFileSync(arquivoSessao(), safeStorage.encryptString(dados), { mode: 0o600 });
}

/** Apaga config, sessão e caches deste PC (opção "Limpar dados do computador"). */
export function apagarTudoLocal(): void {
  rmSync(arquivoConfig(), { force: true });
  rmSync(arquivoSessao(), { force: true });
}
