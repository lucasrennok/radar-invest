import type { Notificacao } from '@radar/shared';
import { useEffect, useRef } from 'react';
import { useApp } from './contexto';
import { ponte } from './ponte';

/** Mantém o WebSocket (no processo principal) conectado enquanto há login; reconecta com espera crescente. */
export function useTempoReal(aoNotificar: (n: Notificacao) => void): void {
  const { api, usuario } = useApp();
  const callback = useRef(aoNotificar);
  callback.current = aoNotificar;

  useEffect(() => {
    if (!usuario) return;
    let tentativas = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ativo = true;

    const conectar = async () => {
      try {
        await ponte.tempoReal.conectar(await api.urlTempoReal());
        tentativas = 0;
      } catch {
        agendar();
      }
    };
    const agendar = () => {
      if (!ativo) return;
      const espera = Math.min(60_000, 1000 * 2 ** tentativas++) + Math.random() * 1000;
      timer = setTimeout(() => void conectar(), espera);
    };

    const tirarEvento = ponte.tempoReal.aoReceber((e) => {
      if (e.tipo === 'notificacao') callback.current(e.dados as Notificacao);
    });
    const tirarQueda = ponte.tempoReal.aoCair((codigo) => {
      if (codigo !== 4001) agendar(); // 4001 = sessão encerrada no servidor
    });
    void conectar();
    return () => {
      ativo = false;
      clearTimeout(timer);
      tirarEvento();
      tirarQueda();
      void ponte.tempoReal.desconectar();
    };
  }, [api, usuario]);
}
