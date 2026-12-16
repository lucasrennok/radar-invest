import { TriangleAlert } from 'lucide-react';
import { formatarPercentual } from '@radar/shared';
import type { ReactNode } from 'react';
import { useT } from '../i18n';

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
  const t = useT();
  if (carregando) return <div className="estado">{t('Carregando…')}</div>;
  if (erro)
    return (
      <div className="estado erro com-icone" style={{ justifyContent: 'center', width: '100%' }}>
        <TriangleAlert size={18} /> {erro}
      </div>
    );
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
  const t = useT();
  return <p className="aviso">{t('Ferramenta de análise e estudo. Não é recomendação de investimento.')}</p>;
}
