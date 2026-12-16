import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { useT } from '../i18n';

// window.prompt não existe no Electron, então o app tem o próprio diálogo de texto.
interface Pedido {
  titulo: string;
  mensagem?: string;
  valor?: string;
  senha?: boolean;
  confirmar?: string;
  perigo?: boolean;
}
type PedirTexto = (p: Pedido) => Promise<string | null>;

const Contexto = createContext<PedirTexto>(async () => null);
export const usePedirTexto = () => useContext(Contexto);

export function ProvedorDialogo({ children }: { children: ReactNode }) {
  const t = useT();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [texto, setTexto] = useState('');
  const resolver = useRef<(v: string | null) => void>(() => undefined);

  const pedir: PedirTexto = (p) =>
    new Promise((resolve) => {
      resolver.current = resolve;
      setTexto(p.valor ?? '');
      setPedido(p);
    });
  const fechar = (v: string | null) => {
    resolver.current(v);
    setPedido(null);
  };

  return (
    <Contexto.Provider value={pedir}>
      {children}
      {pedido && (
        <div className="fundo-dialogo" onClick={() => fechar(null)}>
          <form
            className="cartao dialogo"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              fechar(texto);
            }}
          >
            <h2>{pedido.titulo}</h2>
            {pedido.mensagem && <p className="secundario">{pedido.mensagem}</p>}
            <input
              autoFocus
              type={pedido.senha ? 'password' : 'text'}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={500}
            />
            <div className="linha fim">
              <button type="button" onClick={() => fechar(null)}>
                {t('Cancelar')}
              </button>
              <button className={pedido.perigo ? 'perigo' : 'primario'}>{pedido.confirmar ?? 'OK'}</button>
            </div>
          </form>
        </div>
      )}
    </Contexto.Provider>
  );
}
