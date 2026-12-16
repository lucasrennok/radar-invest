import { app, BrowserWindow, ipcMain, Menu, nativeImage, nativeTheme, net, Notification, protocol, session, shell, Tray } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { apagarTudoLocal, lerConfig, lerSessao, salvarConfig, salvarSessao } from './armazenamento';
import { ConexaoTempoReal, type EventoTempoReal } from './tempoReal';

const DEV_URL = process.env.VITE_DEV_SERVER_URL;

/** Textos do processo principal (bandeja e notificação de teste) no idioma escolhido. */
const textos = {
  pt: { abrir: 'Abrir Radar Invest', sair: 'Sair', teste: 'As notificações estão funcionando.' },
  en: { abrir: 'Open Radar Invest', sair: 'Quit', teste: 'Notifications are working.' },
};
const txt = () => textos[lerConfig().idioma] ?? textos.pt;

/** Cor de fundo da janela antes da tela carregar, para não piscar escuro no modo claro. */
function corDeFundo(): string {
  const { modo } = lerConfig();
  const escuro = modo === 'escuro' || (modo === 'sistema' && nativeTheme.shouldUseDarkColors);
  return escuro ? '#0d1117' : '#f6f8fa';
}
/**
 * O app empacotado é servido por app://radar (e não file://): assim a origem é fixa e conhecida,
 * a API libera só ela no CORS e a CSP 'self' fica restrita aos arquivos do próprio app.
 */
const ORIGEM_APP = 'app://radar';
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

function registrarProtocolo(): void {
  const raiz = path.join(__dirname, '..', 'dist');
  protocol.handle('app', (req) => {
    const url = new URL(req.url);
    const caminho = path.normalize(path.join(raiz, decodeURIComponent(url.pathname)));
    // Bloqueia ../ para fora da pasta do app
    if (url.host !== 'radar' || !caminho.startsWith(raiz)) return new Response('Não encontrado', { status: 404 });
    return net.fetch(pathToFileURL(caminho).toString());
  });
}
let janela: BrowserWindow | null = null;
let bandeja: Tray | null = null;
let saindo = false;
let sessaoEmMemoria: string | null = null;

// Uma instância só: abrir de novo traz a janela existente para frente.
if (!app.requestSingleInstanceLock()) {
  // Já existe um Radar Invest aberto (talvez minimizado na bandeja): ele recebe o foco e este sai.
  console.log('Radar Invest já está aberto. Procure o ícone na bandeja do Windows (perto do relógio) ou feche o processo electron.exe.');
  app.exit(0);
}
app.setAppUserModelId('br.radarinvest.desktop'); // necessário para notificações no Windows

const icone = () => nativeImage.createFromPath(path.join(__dirname, '..', 'build', 'icon.png'));

function criarJanela(): void {
  janela = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: corDeFundo(),
    title: 'Radar Invest',
    icon: icone(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
    },
  });
  janela.once('ready-to-show', () => janela?.show());

  // Links externos abrem no navegador do sistema, nunca dentro do app.
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  janela.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith(DEV_URL ?? ORIGEM_APP)) return;
    e.preventDefault();
  });

  janela.on('close', (e) => {
    if (!saindo && lerConfig().minimizarNaBandeja) {
      e.preventDefault();
      janela?.hide();
    }
  });

  if (DEV_URL) void janela.loadURL(DEV_URL);
  else void janela.loadURL(`${ORIGEM_APP}/index.html`);
}

function montarMenuBandeja(): void {
  bandeja?.setContextMenu(
    Menu.buildFromTemplate([
      { label: txt().abrir, click: mostrar },
      { type: 'separator' },
      {
        label: txt().sair,
        click: () => {
          saindo = true;
          app.quit();
        },
      },
    ]),
  );
}

function criarBandeja(): void {
  bandeja = new Tray(icone().resize({ width: 16, height: 16 }));
  bandeja.setToolTip('Radar Invest');
  montarMenuBandeja();
  bandeja.on('click', mostrar);
}

function mostrar(): void {
  if (!janela) criarJanela();
  janela?.show();
  janela?.focus();
}

const tempoReal = new ConexaoTempoReal(
  (evento: EventoTempoReal) => {
    janela?.webContents.send('tempoReal:evento', evento);
    if (evento.tipo === 'notificacao' && lerConfig().notificacoesNativas && Notification.isSupported()) {
      const dados = evento.dados as { titulo?: string; corpo?: string; ticker?: string | null };
      const n = new Notification({ title: String(dados.titulo ?? 'Radar Invest'), body: String(dados.corpo ?? ''), icon: icone() });
      n.on('click', () => {
        mostrar();
        janela?.webContents.send('navegar', dados.ticker ? `/ativo/${dados.ticker}` : '/notificacoes');
      });
      n.show();
    }
  },
  (codigo) => janela?.webContents.send('tempoReal:caiu', codigo),
);

function registrarIpc(): void {
  // Só aceita chamadas da própria janela do app
  const confiavel = (e: Electron.IpcMainInvokeEvent) => e.sender === janela?.webContents;
  const handle = (canal: string, fn: (...args: never[]) => unknown) =>
    ipcMain.handle(canal, (e, ...args) => {
      if (!confiavel(e)) throw new Error('origem não permitida');
      return (fn as (...a: unknown[]) => unknown)(...args);
    });

  handle('config:ler', () => lerConfig());
  handle('config:salvar', (parcial: unknown) => {
    const nova = salvarConfig(parcial);
    montarMenuBandeja(); // idioma pode ter mudado
    if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: nova.iniciarComWindows, args: ['--oculto'] });
    return nova;
  });
  handle('sessao:ler', () => sessaoEmMemoria ?? lerSessao());
  handle('sessao:salvar', (dados: string | null) => {
    if (dados !== null && (typeof dados !== 'string' || dados.length > 10_000)) throw new Error('sessão inválida');
    sessaoEmMemoria = dados;
    salvarSessao(dados);
    if (dados === null) tempoReal.fechar();
  });
  handle('tempoReal:conectar', (url: string) => {
    const servidor = new URL(lerConfig().servidor);
    const alvo = new URL(url);
    // Só conecta no servidor configurado (evita o renderer ser usado para abrir conexões arbitrárias)
    if (alvo.host !== servidor.host || !['ws:', 'wss:'].includes(alvo.protocol)) throw new Error('servidor não permitido');
    tempoReal.conectar(alvo.toString());
  });
  handle('tempoReal:desconectar', () => tempoReal.fechar());
  handle('dados:limpar', async () => {
    tempoReal.fechar();
    sessaoEmMemoria = null;
    apagarTudoLocal();
    await session.defaultSession.clearCache();
    await session.defaultSession.clearStorageData();
    app.relaunch();
    saindo = true;
    app.exit(0);
  });
  handle('cache:limpar', async () => {
    await session.defaultSession.clearCache();
    return true;
  });
  handle('app:info', () => ({ versao: app.getVersion(), plataforma: process.platform, pastaDados: app.getPath('userData') }));
  handle('notificacao:teste', () => {
    new Notification({ title: 'Radar Invest', body: txt().teste, icon: icone() }).show();
  });
}

app.on('second-instance', mostrar);
app.on('before-quit', () => {
  saindo = true;
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !lerConfig().minimizarNaBandeja) app.quit();
});

void app.whenReady().then(() => {
  // A CSP fica no index.html; aqui só liberamos a permissão de notificação e negamos o resto (câmera, microfone…).
  session.defaultSession.setPermissionRequestHandler((_wc, permissao, callback) => callback(permissao === 'notifications'));
  registrarProtocolo();
  registrarIpc();
  criarJanela();
  criarBandeja();
  if (process.argv.includes('--oculto')) janela?.hide();
});
