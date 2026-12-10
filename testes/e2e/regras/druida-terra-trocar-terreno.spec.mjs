// Issue #151: troca de terreno do Círculo da Terra pelo card da característica; as sempre
// preparadas do terreno antigo saem e as do novo entram, sem tocar nas demais.
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirBlocosRecursos, abrirFicha, assentar, clicarSeletorFicha, personagemSalvo } from './helpers-regras.mjs';

const BOTAO = '[data-druida-subclasse-acao="trocar_terreno"]';
// Raio de Fogo e Raio de Gelo são truques (círculo 0) e moram em magias_conhecidas.
const ARIDO = [['Mãos Flamejantes', 1], ['Raio de Fogo', 0], ['Turvar', 2]];
const POLAR = ['Névoa Obscurecente', 'Paralisar Pessoa', 'Raio de Gelo'];
const sempreDruida = ARIDO.filter(([, c]) => c > 0).map(([nome, circulo]) => ({ nome, circulo, origem: 'sempre', classe: 'Druida' }));
const truqueDruida = [{ nome: 'Raio de Fogo', circulo: 0, origem: 'sempre', classe: 'Druida' }];

/**
 * Abre o card Magias do Círculo da Terra, troca o terreno para o informado pelo
 * popup de cards e confirma.
 */
async function trocarPara(page, terreno) {
  await page.locator('summary', { hasText: 'Magias do Círculo da Terra' }).first().click();
  await clicarSeletorFicha(page, BOTAO, { esperar: '#btn-confirmar-terreno' });
  await page.locator(`[data-opcao="${terreno}"] .opcao-check`).click();
  await page.locator('#btn-confirmar-terreno').click();
  await assentar(page).catch(() => {});
}

/** Confere que as sempre preparadas de Druida são exatamente as do Polar, cada uma uma vez. */
function conferirPolar(salvo) {
  const sempre = [...salvo.magias_preparadas, ...(salvo.magias_conhecidas || [])].filter((m) => m.origem === 'sempre').map((m) => m.nome);
  for (const [nome] of ARIDO) expect(sempre, `${nome} é só do Árido`).not.toContain(nome);
  for (const nome of POLAR) expect(sempre.filter((n) => n === nome), `${nome} uma vez`).toHaveLength(1);
}

test('Druida 3 da Terra troca Árido por Polar: as sempre preparadas acompanham', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    classe: 'Druida', subclasse: 'Círculo da Terra', nivel: 3, xp: 900, atributos: ATRIBUTOS_REGRAS,
    classes: [{ classe: 'Druida', subclasse: 'Círculo da Terra', nivel: 3, ordem: 0 }], schema_versao: 2,
    escolhas_classe: { circulo_terra_terreno: 'Árido' }, magias_conhecidas: truqueDruida,
    magias_preparadas: [...sempreDruida, { nome: 'Curar Ferimentos', circulo: 1 }],
  }, 'regras-151-terra');
  await assentar(page).catch(() => {});
  await abrirBlocosRecursos(page).catch(() => {});
  await trocarPara(page, 'Polar');

  const salvo = await personagemSalvo(page);
  expect(salvo.escolhas_classe.circulo_terra_terreno).toBe('Polar');
  conferirPolar(salvo);
  expect(salvo.magias_preparadas.map((m) => m.nome), 'magia comum fica').toContain('Curar Ferimentos');
  // O cache usado por "preencher espaço livre" já enxerga o terreno novo, sem recarregar a ficha.
  const cache = await page.evaluate(async () => {
    const e = await import(new URL('./js/sheet/estado.js', location.href).href);
    return (e.magiasSempreCache || []).map((m) => m.nome);
  });
  expect(cache).toContain('Névoa Obscurecente');
  expect(cache).not.toContain('Mãos Flamejantes');
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Mago 5/Druida 3 da Terra troca o terreno sem mexer nas magias do Mago', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, {
    classe: 'Mago', subclasse: '', nivel: 8, xp: 34000, atributos: ATRIBUTOS_REGRAS,
    classes: [{ classe: 'Mago', subclasse: '', nivel: 5, ordem: 0 }, { classe: 'Druida', subclasse: 'Círculo da Terra', nivel: 3, ordem: 1 }],
    schema_versao: 2,
    escolhas_classe: { circulo_terra_terreno: 'Árido' }, magias_conhecidas: truqueDruida,
    magias_preparadas: [...sempreDruida, { nome: 'Mísseis Mágicos', circulo: 1, classe: 'Mago' }, { nome: 'Escudo Arcano', circulo: 1, classe: 'Mago' }],
  }, 'regras-151-multi');
  await assentar(page).catch(() => {});
  await abrirBlocosRecursos(page).catch(() => {});
  await trocarPara(page, 'Polar');

  const salvo = await personagemSalvo(page);
  expect(salvo.escolhas_classe.circulo_terra_terreno).toBe('Polar');
  conferirPolar(salvo);
  const nomes = salvo.magias_preparadas.map((m) => m.nome);
  expect(nomes).toContain('Mísseis Mágicos');
  expect(nomes).toContain('Escudo Arcano');
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
