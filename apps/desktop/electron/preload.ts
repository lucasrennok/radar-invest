// Ponte mínima e tipada entre a tela (renderer) e o sistema. Nada de Node exposto.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';

const ouvir = (canal: string, fn: (...args: unknown[]) => void) => {
  const handler = (_e: IpcRendererEvent, ...args: unknown[]) => fn(...args);
  ipcRenderer.on(canal, handler);
  return () => ipcRenderer.removeListener(canal, handler);
};

contextBridge.exposeInMainWorld('radar', {
  config: {
    ler: () => ipcRenderer.invoke('config:ler'),
    salvar: (parcial: unknown) => ipcRenderer.invoke('config:salvar', parcial),
  },
  sessao: {
    ler: () => ipcRenderer.invoke('sessao:ler'),
    salvar: (dados: string | null) => ipcRenderer.invoke('sessao:salvar', dados),
  },
  tempoReal: {
    conectar: (url: string) => ipcRenderer.invoke('tempoReal:conectar', url),
    desconectar: () => ipcRenderer.invoke('tempoReal:desconectar'),
    aoReceber: (fn: (evento: unknown) => void) => ouvir('tempoReal:evento', fn),
    aoCair: (fn: (codigo: unknown) => void) => ouvir('tempoReal:caiu', fn),
  },
  aoNavegar: (fn: (rota: unknown) => void) => ouvir('navegar', fn),
  limparDadosDoComputador: () => ipcRenderer.invoke('dados:limpar'),
  limparCache: () => ipcRenderer.invoke('cache:limpar'),
  info: () => ipcRenderer.invoke('app:info'),
  testarNotificacao: () => ipcRenderer.invoke('notificacao:teste'),
});
