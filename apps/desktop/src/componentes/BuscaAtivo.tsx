import { useEffect, useState } from 'react';
import { useApp } from '../lib/contexto';

/** Campo de busca de ativos com sugestões (debounce de 300 ms). */
export function BuscaAtivo({
  aoEscolher,
  placeholder = 'Buscar ativo (ex.: PETR4, HGLG11)',
}: {
  aoEscolher: (ticker: string) => void;
  placeholder?: string;
}) {
  const { api } = useApp();
  const [termo, setTermo] = useState('');
  const [sugestoes, setSugestoes] = useState<{ ticker: string; nome: string; tipo: string }[]>([]);

  useEffect(() => {
    if (termo.trim().length < 2) {
      setSugestoes([]);
      return;
    }
    const id = setTimeout(() => {
      api.buscar(termo.trim()).then(
        (r) => setSugestoes(r.slice(0, 8)),
        () => setSugestoes([]),
      );
    }, 300);
    return () => clearTimeout(id);
  }, [termo, api]);

  const escolher = (t: string) => {
    aoEscolher(t.toUpperCase());
    setTermo('');
    setSugestoes([]);
  };

  return (
    <div className="busca">
      <input
        value={termo}
        placeholder={placeholder}
        onChange={(e) => setTermo(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && termo.trim() && escolher(sugestoes[0]?.ticker ?? termo.trim())}
        aria-label="Buscar ativo"
      />
      {sugestoes.length > 0 && (
        <ul className="sugestoes">
          {sugestoes.map((s) => (
            <li key={s.ticker}>
              <button type="button" onClick={() => escolher(s.ticker)}>
                <strong>{s.ticker}</strong> <span>{s.nome}</span> <em>{s.tipo.toUpperCase()}</em>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
