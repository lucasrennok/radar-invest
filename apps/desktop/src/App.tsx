import { useCallback, useEffect, useState } from 'react';
import { useApp } from './lib/contexto';
import { ponte } from './lib/ponte';
import { ir, useRota } from './lib/rota';
import { useTempoReal } from './lib/tempoReal';
import { Admin } from './paginas/Admin';
import { Alertas } from './paginas/Alertas';
import { Ativo } from './paginas/Ativo';
import { Calculadoras } from './paginas/Calculadoras';
import { Carteira } from './paginas/Carteira';
import { Configuracoes } from './paginas/Configuracoes';
import { Entrar } from './paginas/Entrar';
import { Favoritos } from './paginas/Favoritos';
import { Noticias } from './paginas/Noticias';
import { Notificacoes } from './paginas/Notificacoes';
import { Painel } from './paginas/Painel';
import { Shell } from './componentes/Shell';
import { useT } from './i18n';

export function App() {
  const t = useT();
  const { usuario, carregando, api } = useApp();
  const rota = useRota();
  const [naoLidas, setNaoLidas] = useState(0);
  const [toast, setToast] = useState<{ titulo: string; corpo: string } | null>(null);

  const contarNaoLidas = useCallback(() => {
    api.notificacoes(1).then(
      (r) => setNaoLidas(r.naoLidas),
      () => undefined,
    );
  }, [api]);

  useEffect(() => {
    if (usuario) contarNaoLidas();
  }, [usuario, contarNaoLidas]);
  useEffect(() => ponte.aoNavegar(ir), []);

  useTempoReal((n) => {
    setNaoLidas((v) => v + 1);
    setToast({ titulo: n.titulo, corpo: n.corpo });
    setTimeout(() => setToast(null), 6000);
  });

  if (carregando) return <div className="estado tela-cheia">{t('Carregando…')}</div>;
  if (!usuario) return <Entrar />;

  const [caminho = '/', busca = ''] = rota.split('?');
  const params = new URLSearchParams(busca);
  let pagina;
  if (caminho.startsWith('/ativo/')) pagina = <Ativo ticker={decodeURIComponent(caminho.slice(7)).toUpperCase()} key={caminho} />;
  else if (caminho === '/carteira') pagina = <Carteira />;
  else if (caminho === '/favoritos') pagina = <Favoritos />;
  else if (caminho === '/alertas') pagina = <Alertas tickerInicial={params.get('ticker') ?? ''} key={busca} />;
  else if (caminho === '/calculadoras') pagina = <Calculadoras />;
  else if (caminho === '/noticias') pagina = <Noticias />;
  else if (caminho === '/notificacoes') pagina = <Notificacoes aoLer={() => setNaoLidas(0)} />;
  else if (caminho === '/configuracoes') pagina = <Configuracoes />;
  else if (caminho === '/admin' && usuario.papel === 'admin') pagina = <Admin />;
  else pagina = <Painel />;

  return (
    <>
      <Shell caminho={caminho} naoLidas={naoLidas}>
        {pagina}
      </Shell>
      {toast && (
        <div className="toast" role="status" onClick={() => setToast(null)}>
          <strong>{toast.titulo}</strong>
          <span>{toast.corpo}</span>
        </div>
      )}
    </>
  );
}
