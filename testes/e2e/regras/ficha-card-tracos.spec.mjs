// ============================================================
// Card "Traços e talentos": usos à vista no alto e o resto em grupos
// recolhidos por origem.
// ============================================================
import { test, expect } from '@playwright/test';
import { ATRIBUTOS_REGRAS, abrirFicha, personagemSalvo } from './helpers-regras.mjs';

const CAMPEAO = {
  classe: 'Guerreiro', nivel: 8, subclasse: 'Campeão', especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  maestrias_arma: ['Adaga', 'Espada Longa', 'Arco Longo', 'Machado Grande'],
};

/** Abre a ficha na largura pedida e devolve o card e um localizador de grupo por id. */
async function abrirCard(context, campos, largura = 390) {
  const lado = await abrirFicha(context, campos);
  await lado.page.setViewportSize({ width: largura, height: 844 });
  const card = lado.page.locator('#card-talentos');
  return { ...lado, card, grupo: (id) => card.locator(`details[data-details-id="${id}"]`) };
}

/** Linha à vista (fora dos grupos) cujo título contém `nome`. */
const linhaAVista = (card, nome) => card.locator('> .tracos-origem > details', { has: card.page().locator('summary', { hasText: nome }) });

/** Abertos e fechados do card, por `data-details-id`. */
const estados = (card) => card.locator('details[data-details-id]').evaluateAll(
  (lista) => Object.fromEntries(lista.map((d) => [d.dataset.detailsId, d.open])),
);

test('Guerreiro 8 Campeão: usos à vista e grupos fechados com a contagem', async ({ context }) => {
  const { page, card, grupo, erros } = await abrirCard(context, CAMPEAO);
  await expect(card.locator('.card-header h2')).toHaveText('Traços e talentos');
  for (const [nome, contador] of [['Recuperar Fôlego', '3/3'], ['Surto de Ação', '1/1']]) {
    await expect(linhaAVista(card, nome)).toHaveCount(1);
    await expect(linhaAVista(card, nome).locator('summary')).toBeVisible();
    await expect(linhaAVista(card, nome).locator('summary')).toContainText(contador);
  }

  for (const [id, nome] of [['tracos-classe-Guerreiro', 'Guerreiro'], ['tracos-subclasse-Campeão', 'Campeão'], ['tracos-especie', 'Humano']]) {
    await expect(grupo(id)).not.toHaveAttribute('open', /.*/);
    const total = await grupo(id).locator('> details').count();
    expect(total, nome).toBeGreaterThan(0);
    await expect(grupo(id).locator('> summary h3')).toHaveText(`${nome} (${total})`);
  }
  await expect(grupo('proficiencias-equipamento')).not.toHaveAttribute('open', /.*/);
  await expect(grupo('proficiencias-equipamento').locator('> summary h3')).toHaveText('Proficiências');
  await expect(grupo('tracos-subclasse-Campeão').locator('> summary')).toContainText('1 a escolher');
  await expect(grupo('tracos-classe-Guerreiro').locator('> summary')).not.toContainText('a escolher');
  await expect(page.locator('h2', { hasText: /Características de Classe|Subclasse —|Traços de Espécie/ })).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('Recuperar Fôlego: gastar um uso baixa o contador e a linha continua aberta', async ({ context }) => {
  const { card, grupo, erros } = await abrirCard(context, CAMPEAO);
  await grupo('tracos-especie').locator('> summary').click();
  const linha = linhaAVista(card, 'Recuperar Fôlego');
  await linha.locator('summary').click();
  const antes = await estados(card);

  await linha.locator('button').first().click();
  await expect(linha.locator('summary')).toContainText('2/3');
  expect(await estados(card)).toEqual(antes);
  await expect(linha).toHaveAttribute('open', '');
  expect(erros).toEqual([]);
});

test('Aasimar: Mãos Curativas à vista; usar não abre nem fecha grupo', async ({ context }) => {
  const { page, card, grupo, erros } = await abrirCard(context, { ...CAMPEAO, especie: 'Aasimar' });
  await grupo('tracos-classe-Guerreiro').locator('> summary').click();
  const linha = linhaAVista(card, 'Mãos Curativas');
  await linha.locator('summary').click();
  const antes = await estados(card);

  await linha.locator('[data-maos-curativas]').click();
  await expect(linha.locator('[data-maos-curativas]')).toHaveText(/Usado/);
  expect(await estados(card)).toEqual(antes);
  expect((await personagemSalvo(page)).usos_habilidades['especie_Mãos Curativas']).toBeTruthy();
  expect(erros).toEqual([]);
});

test('Sortudo: contador e os dois botões à vista; gastar baixa de 3 para 2', async ({ context }) => {
  const { card, erros } = await abrirCard(context, { ...CAMPEAO, nivel: 5, talentos: ['Sortudo'] });
  const sorte = card.locator('> .tracos-origem > .tracos-sortudo');
  await expect(sorte).toContainText('3/3');
  await expect(card.locator('> .tracos-origem', { has: sorte.page().locator('.tracos-sortudo') }).locator('h3')).toHaveText('Talentos');
  await expect(sorte.locator('[data-sortudo-acao="desvantagem"]')).toBeVisible();
  await sorte.locator('[data-sortudo-acao="vantagem"]').click();
  await expect(sorte).toContainText('2/3');
  await sorte.locator('[data-sortudo-acao="desvantagem"]').click();
  await expect(sorte).toContainText('1/3');
  expect(erros).toEqual([]);
});

test('Talento com uso à vista: marcar o uso do Ritual Rápido sem abrir grupo', async ({ context }) => {
  const { card, erros } = await abrirCard(context, {
    ...CAMPEAO, talentos: ['Conjurador Ritualista'],
    recursos: { talentos: { conjurador_ritualista: { ritual_rapido_usado: false } } },
  });
  const linha = linhaAVista(card, 'Conjurador Ritualista');
  await linha.locator('summary').click();
  await linha.locator('[data-talento-recurso="ritual-rapido"]').click();
  await expect(linha.locator('[data-talento-recurso="ritual-rapido"]')).toHaveText('Restaurar');
  await expect(linha).toHaveAttribute('open', '');
  expect(erros).toEqual([]);
});

test('Clérigo 5 / Mago 5: um grupo por classe e por subclasse, sem linha repetida', async ({ context }) => {
  const { card, grupo, erros } = await abrirCard(context, {
    classe: 'Clérigo', nivel: 10, subclasse: 'Domínio da Vida', especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
    schema_versao: 2,
    classes: [
      { classe: 'Clérigo', nivel: 5, subclasse: 'Domínio da Vida', ordem: 0 },
      { classe: 'Mago', nivel: 5, subclasse: 'Evocador', ordem: 1 },
    ],
  });
  const ids = await card.locator('.tracos-grupo').evaluateAll((g) => g.map((d) => d.dataset.detailsId));
  expect(ids.filter((id) => /^tracos-(classe|subclasse)-/.test(id))).toEqual([
    'tracos-classe-Clérigo', 'tracos-classe-Mago', 'tracos-subclasse-Domínio da Vida', 'tracos-subclasse-Evocador',
  ]);
  expect(new Set(ids).size).toBe(ids.length);
  await expect(grupo('tracos-classe-Mago').locator('> summary h3')).toHaveText(/^Mago \(\d+\)$/);

  const linhas = await card.locator('details[data-details-id^="traco-"]').evaluateAll((l) => l.map((d) => d.dataset.detailsId));
  expect(new Set(linhas).size).toBe(linhas.length);
  await expect(linhaAVista(card, 'Canalizar Divindade').locator('summary')).toBeVisible();
  await expect(linhaAVista(card, 'Recuperação Arcana').locator('summary')).toBeVisible();
  expect(erros).toEqual([]);
});

/** Linhas à vista sob o rótulo da origem `id`. */
const origem = (card, id) => card.locator(`> .tracos-origem[data-origem="${id}"]`);

test('Clérigo 5 / Paladino 5: cada Canalizar Divindade sob a sua classe, com contador próprio', async ({ context }) => {
  const { card, erros } = await abrirCard(context, {
    classe: 'Clérigo', nivel: 10, subclasse: 'Domínio da Vida', especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
    schema_versao: 2,
    classes: [
      { classe: 'Clérigo', nivel: 5, subclasse: 'Domínio da Vida', ordem: 0 },
      { classe: 'Paladino', nivel: 5, subclasse: 'Juramento da Devoção', ordem: 1 },
    ],
  });
  const canalizar = (classe) => origem(card, `tracos-classe-${classe}`).locator(`details[data-details-id="traco-classe-${classe}-${classe === 'Clérigo' ? 2 : 3}-Canalizar Divindade"]`);
  for (const classe of ['Clérigo', 'Paladino']) {
    await expect(origem(card, `tracos-classe-${classe}`).locator('h3')).toHaveText(classe);
    await expect(canalizar(classe).locator('summary')).toContainText('2/2');
  }
  const altura = await origem(card, 'tracos-classe-Paladino').locator('h3').evaluate((h) => h.getBoundingClientRect().height);
  expect(altura).toBeLessThanOrEqual(20);

  await canalizar('Paladino').locator('summary').click();
  await canalizar('Paladino').locator('[data-paladino-acao="canalizar"]').click();
  await expect(canalizar('Paladino').locator('summary')).toContainText('1/2');
  await expect(canalizar('Clérigo').locator('summary')).toContainText('2/2');
  await expect(canalizar('Paladino')).toHaveAttribute('open', '');
  await expect(canalizar('Clérigo')).not.toHaveAttribute('open', /.*/);
  expect(erros).toEqual([]);
});

test('Subclasse com todas as linhas à vista mostra o nome no rótulo', async ({ context }) => {
  const { card, grupo, erros } = await abrirCard(context, {
    classe: 'Druida', nivel: 5, subclasse: 'Círculo das Estrelas', especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  });
  await expect(grupo('tracos-subclasse-Círculo das Estrelas')).toHaveCount(0);
  await expect(origem(card, 'tracos-subclasse-Círculo das Estrelas').locator('h3')).toHaveText('Círculo das Estrelas');
  await expect(origem(card, 'tracos-subclasse-Círculo das Estrelas').locator('h3')).toBeVisible();
  expect(erros).toEqual([]);
});

test('Guerreiro 5 / Ladino 1 sem a Especialização: "1 a escolher" no grupo Ladino', async ({ context }) => {
  const { grupo, erros } = await abrirCard(context, {
    ...CAMPEAO, nivel: 6, schema_versao: 2, pericias_proficientes: ['Atletismo', 'Percepção'],
    classes: [
      { classe: 'Guerreiro', nivel: 5, subclasse: 'Campeão', ordem: 0 },
      { classe: 'Ladino', nivel: 1, subclasse: '', ordem: 1 },
    ],
  });
  await expect(grupo('tracos-classe-Ladino').locator('.tracos-pendentes')).toHaveText('1 a escolher');
  await grupo('tracos-classe-Ladino').locator('> summary').click();
  await expect(grupo('tracos-classe-Ladino').locator('details', { hasText: 'Especialista' }).first()).toBeVisible();
  expect(erros).toEqual([]);
});

test('"+ Talento" abre a janela e "Remover talento" funciona pelo grupo Talentos', async ({ context }) => {
  const { page, card, grupo, erros } = await abrirCard(context, { ...CAMPEAO, talentos: ['Alerta'] });
  await card.locator('#btn-add-talento').click();
  await expect(page.locator('#add-talento-lista')).toBeVisible();
  await page.evaluate(() => window.fecharModal());

  await grupo('tracos-talentos').locator('> summary').click();
  const alerta = grupo('tracos-talentos').locator('> details', { hasText: 'Alerta' });
  await alerta.locator('summary').click();
  await alerta.locator('[data-talento-acao="remover"]').click();
  await page.locator('#btn-confirmar-remover-talento').click();
  await expect(grupo('tracos-talentos')).toHaveCount(0);
  expect((await personagemSalvo(page)).talentos).toEqual([]);
  expect(erros).toEqual([]);
});

test('Selo de fonte da subclasse no título do grupo abre a origem sem abrir o grupo', async ({ context }) => {
  const { page, grupo, erros } = await abrirCard(context, {
    classe: 'Mago', nivel: 6, subclasse: 'Necromante', especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
  });
  const necromante = grupo('tracos-subclasse-Necromante');
  await necromante.locator('> summary .selo-fonte').click();
  await expect(page.locator('.popover-fonte')).toBeVisible();
  await expect(necromante).not.toHaveAttribute('open', /.*/);
  expect(erros).toEqual([]);
});

test('Atalho Traços leva ao card; 320 px sem rolagem lateral com os grupos abertos', async ({ context }) => {
  const { page, card, erros } = await abrirCard(context, { ...CAMPEAO, especie: 'Aasimar', talentos: ['Sortudo'] }, 320);
  await page.locator('[data-atalho-ficha="tracos"]').click();
  await expect.poll(() => card.evaluate((el) => {
    const faixa = document.getElementById('ficha-atalhos').getBoundingClientRect().bottom;
    return Math.abs(el.getBoundingClientRect().top - faixa);
  })).toBeLessThan(40);
  for (const resumo of await card.locator('.tracos-grupo > summary').all()) await resumo.click();
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(sobra).toBeLessThanOrEqual(0);
  const fora = await card.evaluate((el) => {
    const direita = el.getBoundingClientRect().right;
    return [...el.querySelectorAll('summary, summary *, button')].filter((x) => x.getBoundingClientRect().right > direita).length;
  });
  expect(fora).toBe(0);
  expect(erros).toEqual([]);
});

test('escolha permanente de Clérigo e Feiticeiro: no grupo recolhido, conta até ser feita', async ({ context }) => {
  const { page, card, grupo, erros } = await abrirCard(context, {
    classe: 'Clérigo', nivel: 13, schema_versao: 2, especie: 'Humano', atributos: ATRIBUTOS_REGRAS,
    classes: [{ classe: 'Clérigo', subclasse: 'Domínio da Vida', nivel: 7, ordem: 0 }, { classe: 'Feiticeiro', subclasse: 'Feitiçaria Dracônica', nivel: 6, ordem: 1 }],
  });
  const clerigo = grupo('tracos-classe-Clérigo');
  const draconica = grupo('tracos-subclasse-Feitiçaria Dracônica');
  await expect(linhaAVista(card, 'Golpes Abençoados')).toHaveCount(0);
  await expect(linhaAVista(card, 'Afinidade Elemental')).toHaveCount(0);

  await expect(clerigo.locator('> summary')).toContainText('1 a escolher');
  await clerigo.locator('> summary').click();
  await clerigo.locator('> details > summary', { hasText: 'Golpes Abençoados' }).click();
  await card.locator('[data-clerigo-golpes-opcao="Golpe Divino"]').click();
  await expect(clerigo.locator('> summary')).not.toContainText('a escolher');

  await expect(draconica.locator('> summary')).toContainText('1 a escolher');
  await draconica.locator('> summary').click();
  await draconica.locator('> details > summary', { hasText: 'Afinidade Elemental' }).click();
  await card.locator('[data-feiticeiro-acao="afinidade-elemental"]').click();
  await page.locator('#draconica-afinidade').selectOption('Ígneo');
  await page.locator('#btn-salvar-afinidade').click();
  await expect(draconica.locator('> summary')).not.toContainText('a escolher');

  const { recursos } = await personagemSalvo(page);
  expect(recursos.clerigo.golpes_abencoados_opcao).toBe('Golpe Divino');
  expect(recursos.feiticeiro.subclasses.draconica.afinidade_elemental).toBe('Ígneo');
  expect(erros).toEqual([]);
});
