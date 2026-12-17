// Termos de uso e política de privacidade: textos em Markdown (src/legal), mostrados num leitor dentro do app.
import { X } from 'lucide-react';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { useT } from '../i18n';
import { useApp } from '../lib/contexto';
import privacidadeEn from '../legal/privacidade.en.md?raw';
import privacidadePt from '../legal/privacidade.pt.md?raw';
import termosEn from '../legal/termos.en.md?raw';
import termosPt from '../legal/termos.pt.md?raw';

export type TipoDocumento = 'termos' | 'privacidade';

const TEXTOS: Record<TipoDocumento, { pt: string; en: string }> = {
  termos: { pt: termosPt, en: termosEn },
  privacidade: { pt: privacidadePt, en: privacidadeEn },
};

/** Negrito (**x**) e itálico (_x_) em linha, como elementos React (nada de innerHTML). */
function emLinha(texto: string): ReactNode[] {
  return texto.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).map((parte, i) => {
    if (parte.startsWith('**') && parte.endsWith('**')) return <strong key={i}>{parte.slice(2, -2)}</strong>;
    if (parte.startsWith('_') && parte.endsWith('_') && parte.length > 2) return <em key={i}>{parte.slice(1, -1)}</em>;
    return <Fragment key={i}>{parte}</Fragment>;
  });
}

/** Markdown simples: títulos, parágrafos, listas e tabelas. */
export function Markdown({ texto }: { texto: string }) {
  const blocos = texto.trim().split(/\n{2,}/);
  return (
    <>
      {blocos.map((bloco, i) => {
        const linhas = bloco.split('\n');
        if (bloco.startsWith('# ')) return <h1 key={i}>{emLinha(bloco.slice(2))}</h1>;
        if (bloco.startsWith('## ')) return <h2 key={i}>{emLinha(bloco.slice(3))}</h2>;
        if (linhas.every((l) => l.startsWith('- ')))
          return (
            <ul key={i}>
              {linhas.map((l, j) => (
                <li key={j}>{emLinha(l.slice(2))}</li>
              ))}
            </ul>
          );
        if (linhas.every((l) => l.startsWith('|'))) {
          const celulas = (l: string) =>
            l
              .split('|')
              .slice(1, -1)
              .map((c) => c.trim());
          const [cab, , ...corpo] = linhas;
          return (
            <table key={i} className="tabela">
              <thead>
                <tr>
                  {celulas(cab!).map((c, j) => (
                    <th key={j}>{emLinha(c)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {corpo.map((l, j) => (
                  <tr key={j}>
                    {celulas(l).map((c, k) => (
                      <td key={k}>{emLinha(c)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          );
        }
        return <p key={i}>{emLinha(linhas.join(' '))}</p>;
      })}
    </>
  );
}

export function textoLegal(tipo: TipoDocumento, idioma: 'pt' | 'en', contato: string): string {
  return TEXTOS[tipo][idioma].replaceAll('{{contato}}', contato);
}

/** Janela de leitura de um documento legal. */
export function DocumentoLegal({ tipo, fechar }: { tipo: TipoDocumento; fechar: () => void }) {
  const t = useT();
  const { config } = useApp();
  const [contato, setContato] = useState<string | null>(null);

  // O contato do operador vem do servidor (CONTATO_PRIVACIDADE no .env da API)
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`${config.servidor}/health`, { signal: ctrl.signal })
      .then((r) => r.json() as Promise<{ contato?: string }>)
      .then((d) => setContato(d.contato || null))
      .catch(() => setContato(null));
    return () => ctrl.abort();
  }, [config.servidor]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [fechar]);

  const texto = textoLegal(tipo, config.idioma, contato ?? t('o administrador desta instalação'));
  return (
    <div className="fundo-dialogo" onClick={fechar}>
      <article className="cartao documento-legal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <button className="botao-icone fechar" onClick={fechar} aria-label={t('Fechar')}>
          <X size={18} />
        </button>
        <div className="documento-corpo">
          <Markdown texto={texto} />
        </div>
      </article>
    </div>
  );
}
