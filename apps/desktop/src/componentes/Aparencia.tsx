import { Monitor, Moon, Sun } from 'lucide-react';
import { useT } from '../i18n';
import { TEMAS } from '../lib/aparencia';
import { useApp } from '../lib/contexto';
import type { ConfigLocal } from '../lib/ponte';
import { Cartao } from './ui';

/** Idioma, modo (claro/escuro/sistema) e template de cores. Fica salvo neste computador. */
export function Aparencia() {
  const t = useT();
  const { config, salvarConfig } = useApp();
  const salvar = (p: Partial<ConfigLocal>) => void salvarConfig(p);

  return (
    <Cartao titulo={t('Aparência e idioma')} className="largura-total">
      <div className="linha" style={{ gap: '1.5rem' }}>
        <div>
          <p className="secundario">{t('Idioma')}</p>
          <div className="segmentado" role="radiogroup" aria-label={t('Idioma')}>
            {(
              [
                ['pt', 'Português'],
                ['en', 'English'],
              ] as const
            ).map(([id, nome]) => (
              <button
                key={id}
                role="radio"
                aria-checked={config.idioma === id}
                className={config.idioma === id ? 'ativo' : ''}
                onClick={() => salvar({ idioma: id })}
              >
                {nome}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="secundario">{t('Modo')}</p>
          <div className="segmentado" role="radiogroup" aria-label={t('Modo')}>
            {(
              [
                ['escuro', 'Escuro', Moon],
                ['claro', 'Claro', Sun],
                ['sistema', 'Sistema', Monitor],
              ] as const
            ).map(([id, nome, Icone]) => (
              <button
                key={id}
                role="radio"
                aria-checked={config.modo === id}
                className={config.modo === id ? 'ativo' : ''}
                onClick={() => salvar({ modo: id })}
              >
                <span className="com-icone">
                  <Icone size={15} /> {t(nome)}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="secundario">{t('Template')}</p>
      <div className="temas" role="radiogroup" aria-label={t('Template')}>
        {TEMAS.map((tema) => (
          <button
            key={tema.id}
            role="radio"
            aria-checked={config.tema === tema.id}
            className={`amostra-tema ${config.tema === tema.id ? 'ativo' : ''}`}
            onClick={() => salvar({ tema: tema.id })}
          >
            <span className="cores">
              {tema.cores.map((c) => (
                <span key={c} style={{ background: c }} />
              ))}
            </span>
            <strong>{t(tema.nome)}</strong>
            <small>{t(tema.descricao)}</small>
          </button>
        ))}
      </div>
    </Cartao>
  );
}
