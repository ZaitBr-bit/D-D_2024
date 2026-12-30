// Issues #157 e #158: as opções de Metamagia mostram o texto do livro (PHB 2024),
// e a Magia Persistente mantém a Concentração (com Vantagem), sem removê-la.
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, abrirBlocosRecursos, assentar, clicarSeletorFicha, personagemSalvo } from './helpers-regras.mjs';

const FEITICEIRO_3 = {
  classe: 'Feiticeiro', subclasse: 'Feitiçaria Dracônica', nivel: 3, xp: 900,
  especie: 'Humano', atributos: { ...ATRIBUTOS_REGRAS, carisma: 16 },
  pericias_proficientes: ['Arcanismo', 'Intuição'],
  magias_preparadas: [{ nome: 'Névoa Obscurecente', circulo: 1 }],
  recursos: { feiticeiro: { metamagias: ['Magia Persistente', 'Magia Cautelosa'], pontos_feiticaria_gastos: 0 } },
};

test('popup da Metamagia traz o texto do livro: Cautelosa sem dano e Persistente com duração dobrada', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, FEITICEIRO_3, 'regras-157-metamagia-texto');
  await abrirBlocosRecursos(page);
  await clicarSeletorFicha(page, '[data-feiticeiro-acao="metamagia-config"]', { esperar: '#metamagia-grid' });

  await page.locator('[data-meta-info="Magia Cautelosa"] .opcao-nome').click();
  await expect(page.locator(".sub-modal-overlay").last())
    .toContainText('não sofre dano se normalmente sofreria metade do dano em caso de sucesso');
  await page.evaluate(() => window.fecharModal());

  await page.locator('[data-meta-info="Magia Persistente"] .opcao-nome').click();
  const popup = page.locator(".sub-modal-overlay").last();
  await expect(popup).toContainText('dobrar sua duração para até o máximo de 24 horas');
  await expect(popup).toContainText('Vantagem em qualquer salvaguarda que realizar para manter essa Concentração');
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});

test('Magia Persistente numa magia de Concentração mantém a Concentração e dá Vantagem para mantê-la', async ({ context }) => {
  const { page, erros } = await abrirFicha(context, FEITICEIRO_3, 'regras-157-persistente-efeito');
  await page.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  await clicarSeletorFicha(page, '[data-conjurar="Névoa Obscurecente"]', { esperar: '[data-meta-cast="Magia Persistente"]' });
  await page.locator('[data-meta-cast="Magia Persistente"]').click();
  await page.locator('#meta-cast-aplicar').click();
  await assentar(page).catch(() => {});

  await expect.poll(async () => {
    const p = await personagemSalvo(page);
    return (p.efeitos_magicos || []).find((e) => e.metamagia_persistente) || null;
  }, { message: 'a conjuração tem de registrar a Persistente no efeito da magia' })
    .toMatchObject({ concentracao: true });
  await page.evaluate(() => window.fecharModal?.());
  await expect(page.locator('[data-atributo="constituicao"] .salva-item').locator('[data-vd-info*="Magia Persistente"]'),
    'salvaguarda de Constituição mostra a Vantagem para manter a Concentração').toHaveCount(1);
  expect(erros, `erros de console/página: ${erros.join('; ')}`).toEqual([]);
});
