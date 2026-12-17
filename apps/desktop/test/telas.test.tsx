// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App';
import { ProvedorDialogo } from '../src/componentes/Dialogo';
import { ProvedorApp } from '../src/lib/contexto';
import { ponte } from '../src/lib/ponte';

// Recharts usa ResizeObserver, que o jsdom não tem
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

const cotacao = (ticker: string, preco: number, variacaoDia: number) => ({
  ticker,
  nome: ticker,
  preco,
  variacaoDia,
  moeda: 'BRL',
  atualizadoEm: '',
  fonte: 'teste',
});
const respostas: Record<string, unknown> = {
  'POST /auth/login': { accessToken: 'a', refreshToken: 'r'.repeat(30), expiraEm: 0 },
  'GET /me': { id: '1', nome: 'lucasrennok', email: 'l@x.com', papel: 'usuario', criadoEm: '2026-12-16T00:00:00Z', preferencias: {} },
  'POST /devices': { id: 'd' },
  'GET /market/overview': {
    indices: [cotacao('^BVSP', 131200, -0.5)],
    indicadores: [{ codigo: 'cdi', nome: 'CDI (% a.a.)', valor: 14.15, data: '2026-12-15T00:00:00Z' }],
    altas: [cotacao('PETR4', 38.5, 1.6)],
    baixas: [cotacao('VALE3', 61.2, -1.5)],
    fonte: 'teste',
  },
  'GET /favorites': [],
  'GET /alerts': [],
  'GET /market/history/%5EBVSP': [{ data: '2026-12-15T00:00:00Z', fechamento: 131000 }],
  'GET /notifications': { itens: [], total: 0, naoLidas: 3 },
  'GET /portfolio': {
    posicoes: [{ id: 'p1', ticker: 'PETR4', tipo: 'acao', quantidade: 100, precoMedio: 30, dividendYield: null, atualizadoEm: '' }],
    resumo: {
      linhas: [
        {
          ticker: 'PETR4',
          tipo: 'acao',
          quantidade: 100,
          precoMedio: 30,
          precoAtual: 38.5,
          investido: 3000,
          valorAtual: 3850,
          resultado: 850,
          resultadoPct: 28.33,
          variacaoDia: 1.6,
          peso: 100,
          rendaMensalEstimada: 0,
        },
      ],
      investido: 3000,
      valorAtual: 3850,
      resultado: 850,
      resultadoPct: 28.33,
      variacaoDiaValor: 60.6,
      variacaoDiaPct: 1.6,
      alocacao: [{ tipo: 'acao', valor: 3850, peso: 100 }],
      rendaMensalEstimada: 0,
      maiorConcentracao: { ticker: 'PETR4', peso: 100 },
    },
    aviso: '',
  },
  'GET /market/indicators': [{ codigo: 'cdi', nome: 'CDI', valor: 14.15, data: '' }],
};

beforeEach(async () => {
  window.location.hash = '';
  await ponte.sessao.salvar(null);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const chave = `${init?.method ?? 'GET'} ${new URL(url).pathname}`;
      const corpo = respostas[chave];
      if (corpo === undefined) return new Response(JSON.stringify({ erro: 'X', mensagem: `sem mock: ${chave}` }), { status: 404 });
      return new Response(JSON.stringify(corpo), { status: 200 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const montar = () =>
  render(
    <ProvedorApp>
      <ProvedorDialogo>
        <App />
      </ProvedorDialogo>
    </ProvedorApp>,
  );

describe('app desktop', () => {
  it('mostra o login e entra no painel', async () => {
    montar();
    expect(await screen.findByText('Bem-vindo de volta')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'l@x.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senhaForte123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByText('Resumo de hoje')).toBeTruthy();
    expect((await screen.findAllByText('PETR4')).length).toBeGreaterThan(0);
    // contador de não lidas no menu
    await waitFor(() => expect(screen.getByText('3')).toBeTruthy());
  });

  it('calcula renda fixa na tela de calculadoras', async () => {
    montar();
    fireEvent.change(await screen.findByLabelText('E-mail'), { target: { value: 'l@x.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senhaForte123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByText('Resumo de hoje');
    window.location.hash = '/calculadoras';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(await screen.findByText('Valor líquido')).toBeTruthy();
    expect(screen.getByText('R$ 21.500,00')).toBeTruthy(); // 10.000 + 23 aportes de 500
    fireEvent.change(screen.getByLabelText('Prazo (meses)'), { target: { value: '0' } });
    expect(await screen.findByText(/prazo|meses/i, { selector: '.erro' })).toBeTruthy();
  });

  it('mostra a carteira com patrimônio e resultado', async () => {
    montar();
    fireEvent.change(await screen.findByLabelText('E-mail'), { target: { value: 'l@x.com' } });
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senhaForte123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    await screen.findByText('Resumo de hoje');
    window.location.hash = '/carteira';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    expect(await screen.findByText('Patrimônio')).toBeTruthy();
    expect(screen.getAllByText('R$ 3.850,00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('R$ 850,00').length).toBeGreaterThan(0);
  });
});
