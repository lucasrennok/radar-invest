import { formatarPercentual } from '@radar/shared';
import type { ReactNode } from 'react';

export function Variacao({ valor }: { valor: number | null | undefined }) {
  if (valor == null) return <span className="neutro">—</span>;
  return <span className={valor > 0 ? 'alta' : valor < 0 ? 'baixa' : 'neutro'}>{formatarPercentual(valor, 2, true)}</span>;
}

export function Estado({
  carregando,
  erro,
  vazio,
  children,
}: {
  carregando?: boolean;
  erro?: string | null;
  vazio?: string | false;
  children?: ReactNode;
}) {
  if (carregando) return <div className="estado">Carregando…</div>;
  if (erro) return <div className="estado erro">⚠️ {erro}</div>;
  if (vazio) return <div className="estado">{vazio}</div>;
  return <>{children}</>;
}

export function Cartao({
  titulo,
  acoes,
  children,
  className = '',
}: {
  titulo?: ReactNode;
  acoes?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`cartao ${className}`}>
      {(titulo || acoes) && (
        <header>
          <h2>{titulo}</h2>
          <div className="acoes">{acoes}</div>
        </header>
      )}
      {children}
    </section>
  );
}

export function Campo({ rotulo, dica, children }: { rotulo: string; dica?: string; children: ReactNode }) {
  return (
    <label className="campo">
      <span>{rotulo}</span>
      {children}
      {dica && <small>{dica}</small>}
    </label>
  );
}

export function Aviso() {
  return <p className="aviso">Ferramenta de análise e estudo. Não é recomendação de investimento.</p>;
}
