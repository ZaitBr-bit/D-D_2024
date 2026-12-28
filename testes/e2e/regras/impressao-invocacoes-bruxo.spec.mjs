// ============================================================
// Issue #166: a impressão e o PDF listam as Invocações Místicas do Bruxo.
// O PDF extrai os blocos do HTML de `gerarHtmlImpressao`.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, assentar } from './helpers-regras.mjs';

const BASE = {
  nome: 'Invoca', especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  classe: 'Bruxo', nivel: 5, xp: 14000,
};

const INVOCACOES = [
  { nome: 'Explosão Agonizante', truque: 'Rajada Mística' },
  { nome: 'Explosão Agonizante', truque: 'Toque Arrepiante' },
  { nome: 'Pacto da Lâmina' },
];

/** Monta a ficha multiclasse Guerreiro 3 / Bruxo 2. */
const multiclasse = (recursos) => ({
  ...BASE, classe: 'Guerreiro', subclasse: 'Campeão', recursos, schema_versao: 2,
  classes: [
    { classe: 'Guerreiro', subclasse: 'Campeão', nivel: 3, ordem: 0 },
    { classe: 'Bruxo', subclasse: '', nivel: 2, ordem: 1 },
  ],
});

/** Gera o HTML de impressão e resume a seção de invocações, se existir. */
async function secaoDeInvocacoes(page) {
  return page.evaluate(async () => {
    const impressao = await import(new URL('./js/sheet/impressao.js', location.href).href);
    const pdf = await import(new URL('./js/sheet/pdf.js', location.href).href);
    const bruxo = await import(new URL('./js/sheet/classes/bruxo.js', location.href).href);
    const html = await impressao.gerarHtmlImpressao();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    // Título da seção sem espaços repetidos.
    const tituloDe = (s) => s.querySelector('.print-section-title')?.textContent.replace(/\s+/g, ' ').trim() || '';
    const secao = [...doc.querySelectorAll('.print-section')].find((s) => tituloDe(s).startsWith('Invocações Místicas ('));
    // Anexa o HTML ao documento vivo para um `onerror` injetado ter chance de rodar.
    const sonda = document.createElement('div');
    sonda.innerHTML = secao?.outerHTML || '';
    document.body.appendChild(sonda);
    await new Promise((r) => setTimeout(r, 200));
    sonda.remove();
    return {
      titulo: secao ? tituloDe(secao) : null,
      max: bruxo.getEstadoRecursosBruxo()?.invocacoesMax ?? null,
      // Nome e descrição de cada escolha, em texto puro.
      feats: [...(secao?.querySelectorAll('.print-feature') || [])].map((f) => ({
        nome: f.querySelector('.print-feature-name').textContent.replace(/\s+/g, ' ').trim(),
        desc: f.querySelector('.print-feature-desc')?.textContent.replace(/\s+/g, ' ').trim() || '',
      })),
      imgs: secao ? secao.querySelectorAll('img').length : 0,
      xss: window.__xss,
      blocos: pdf.extrairBlocosDetalhe(html),
    };
  });
}

/** Abre a ficha, gera o resumo da seção e devolve junto os erros de página. */
async function resumo(context, campos, id) {
  const { page, erros } = await abrirFicha(context, campos, id);
  await assentar(page).catch(() => {});
  return { r: await secaoDeInvocacoes(page), erros };
}

test('Bruxo 5 lista cada escolha com truque e texto do livro', async ({ context }) => {
  const { r, erros } = await resumo(context, { ...BASE, recursos: { bruxo: { invocacoes: INVOCACOES } } }, 'regras-inv-impressao');

  expect(r.max).toBeGreaterThanOrEqual(3);
  expect(r.titulo).toBe(`Invocações Místicas (3/${r.max})`);
  expect(r.feats.map((f) => f.nome)).toEqual([
    'Explosão Agonizante — Rajada Mística',
    'Explosão Agonizante — Toque Arrepiante',
    'Pacto da Lâmina',
  ]);
  expect(r.feats[0].desc).toContain('modificador de Carisma às jogadas de dano');
  expect(r.feats[1].desc).toContain('modificador de Carisma às jogadas de dano');
  expect(r.feats[2].desc).toContain('arma de pacto');
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('o PDF recebe o título e os nomes das invocações', async ({ context }) => {
  const { r, erros } = await resumo(context, { ...BASE, recursos: { bruxo: { invocacoes: INVOCACOES } } }, 'regras-inv-pdf');

  const inicio = r.blocos.findIndex((b) => b.t === 'h2' && b.text.startsWith('Invocações Místicas ('));
  expect(inicio, 'h2 da seção').toBeGreaterThanOrEqual(0);
  const resto = r.blocos.slice(inicio + 1);
  const fim = resto.findIndex((b) => b.t === 'h2');
  const nomes = resto.slice(0, fim < 0 ? resto.length : fim).filter((b) => b.t === 'name').map((b) => b.text);
  expect(nomes).toEqual(r.feats.map((f) => f.nome));
  expect(nomes).toHaveLength(3);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Guerreiro 3 / Bruxo 2 também imprime a seção', async ({ context }) => {
  const { r, erros } = await resumo(context, multiclasse({ bruxo: { invocacoes: [{ nome: 'Pacto da Lâmina' }] } }), 'regras-inv-multiclasse');

  expect(r.titulo).toBe(`Invocações Místicas (1/${r.max})`);
  expect(r.feats.map((f) => f.nome)).toEqual(['Pacto da Lâmina']);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Bruxo sem invocações não imprime a seção', async ({ context }) => {
  const { r } = await resumo(context, BASE, 'regras-inv-vazio');
  expect(r.titulo).toBeNull();
});

test('Guerreiro puro não imprime a seção', async ({ context }) => {
  const { r } = await resumo(context, {
    ...BASE, classe: 'Guerreiro', recursos: { bruxo: { invocacoes: INVOCACOES } },
  }, 'regras-inv-guerreiro');
  expect(r.titulo).toBeNull();
});

test('nome fora do livro sai como texto e o formato antigo em string é aceito', async ({ context }) => {
  const malicioso = '<img src=x onerror=window.__xss=1>';
  const { r } = await resumo(context, {
    ...BASE, recursos: { bruxo: { invocacoes: [{ nome: malicioso, truque: malicioso }, 'Visão Diabólica'] } },
  }, 'regras-inv-escape');

  expect(r.feats.map((f) => f.nome)).toEqual([`${malicioso} — ${malicioso}`, 'Visão Diabólica']);
  expect(r.feats[0].desc).toBe('');
  expect(r.feats[1].desc).toContain('Meia-luz');
  expect(r.imgs).toBe(0);
  expect(r.xss).toBeUndefined();
});
