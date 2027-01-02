// ============================================================
// Criador: rascunho guardado no aparelho e "Continuar de onde parou?".
//
// O rascunho guarda só o que está confirmado, sobrevive a recarregar e a sair
// da tela, e some quando o personagem é criado ou o jogador começa outro.
// ============================================================
import { expect, test } from '@playwright/test';
import {
  PASSOS, estado, irPara, passoAntecedente, passoClasse, preencherAte,
} from './criador-helpers.mjs';
import { abrirSite, assentar, lerToastErro, passoAtual, personagemEmCriacao, personagemSalvo } from './helpers-regras.mjs';
import { instalarFirebaseFalso } from './firebase-falso.mjs';

test.use({ viewport: { width: 390, height: 844 } });

const CHAVE = 'dnd_rascunho_criacao';
// Maior que a espera de 200 ms de aoMudarCriacao.
const DEPOIS_DE_GRAVAR = 300;

const MAGO = {
  classe: 'Mago', pericias: 2, equip: ['A', 'A'], truques: 3, magias: 6, preparadasMago: 4,
  especie: 'Anão', antecedente: 'Sábio', bonus: ['Inteligência', 'Constituição'],
  iniciado: [{ atributo: 'inteligencia' }],
};
const GUERREIRO = {
  classe: 'Guerreiro', escolhasClasse: ['Arquearia'], pericias: 2, equip: ['A', 'A'],
  especie: 'Anão', antecedente: 'Soldado', escolhaAnt: 'Baralho', bonus: ['Força', 'Constituição'],
};
const CLERIGO = {
  classe: 'Clérigo', escolhasClasse: ['Protetor'], pericias: 2, equip: ['A', 'A'], truques: 3, magias: 4,
  especie: 'Anão', antecedente: 'Criminoso', bonus: ['Destreza', 'Constituição'],
};

const continuar = (page) => page.locator('#btn-rascunho-continuar');
const pergunta = (page) => page.locator('#rascunho-resumo');

/** Texto gravado na chave do rascunho, ou null. */
function textoGravado(page) {
  return page.evaluate((chave) => localStorage.getItem(chave), CHAVE);
}

/** Recarrega a página e espera a pergunta do rascunho. */
async function recarregarComRascunho(page) {
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(pergunta(page)).toBeVisible();
}

/** Recarrega, toca em Continuar e espera o passo desenhar. */
async function recarregarEContinuar(page) {
  await recarregarComRascunho(page);
  await continuar(page).click();
  await esperarPasso(page);
}

/** Espera o passo terminar de carregar. */
async function esperarPasso(page) {
  // Em Detalhes sem pendência a linha é a do personagem, que termina no PV.
  await expect(page.locator('#criador-falta')).toHaveText(/^(Falta|Tudo certo)|\. PV \d+$/);
  await assentar(page);
}

/** Abre a criação com `mudar` aplicado ao rascunho gravado por `roteiro` até `ultimo`. */
async function abrirComRascunhoAlterado(context, mudar, roteiro = GUERREIRO, ultimo = 2) {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, roteiro, ultimo);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  const rascunho = JSON.parse(await textoGravado(page));
  await page.evaluate(() => { location.hash = 'personagens'; });
  await expect(page.locator('#wizard-content')).toHaveCount(0);
  const novo = mudar(rascunho) ?? rascunho;
  await page.evaluate(([chave, texto]) => localStorage.setItem(chave, texto), [CHAVE, JSON.stringify(novo)]);
  await page.evaluate(() => { location.hash = 'criar'; });
  return { page, erros };
}

/** Faz a gravação das chaves de `chaves` falhar como armazenamento cheio; `enquanto` limita a uma chave presente. */
function encherArmazenamento(page, chaves, enquanto = null) {
  return page.evaluate(([lista, presente]) => {
    window.__setItem ||= Storage.prototype.setItem;
    window.__recusas = 0;
    Storage.prototype.setItem = function (chave, valor) {
      if (lista.includes(chave) && (!presente || this.getItem(presente) !== null)) {
        window.__recusas += 1;
        throw new DOMException('cheio', 'QuotaExceededError');
      }
      window.__setItem.call(this, chave, valor);
    };
  }, [chaves, enquanto]);
}

/** Volta a aceitar gravações. */
function liberarArmazenamento(page) {
  return page.evaluate(() => { Storage.prototype.setItem = window.__setItem; });
}

test('recarregar em cada passo e continuar devolve o mesmo passo e o mesmo personagem', async ({ context }) => {
  test.setTimeout(180_000);
  const { page, erros } = await abrirSite(context, '#criar');
  for (let passo = 0; passo < PASSOS.length; passo++) {
    await irPara(page, passo);
    await PASSOS[passo](page, MAGO);
    await esperarPasso(page);
    await page.waitForTimeout(DEPOIS_DE_GRAVAR);
    const antes = JSON.parse(await estado(page));
    const visitados = await page.locator('.wizard-step:enabled').count();
    await recarregarEContinuar(page);
    expect(await passoAtual(page), `passo ${passo}`).toBe(passo);
    expect(JSON.parse(await estado(page)), `estado no passo ${passo}`).toEqual(antes);
    await expect(page.locator('.wizard-step:enabled')).toHaveCount(visitados);
  }
  await expect(page.locator('#criador-falta')).toHaveText('Anão Mago, Sábio. PV 9');
  expect(erros).toEqual([]);
});

test('voltar para um passo anterior e recarregar mantém os visitados', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 3);
  await page.locator('.wizard-step[data-step="1"]').click();
  await esperarPasso(page);
  await recarregarEContinuar(page);
  expect(await passoAtual(page)).toBe(1);
  await page.locator('.wizard-step[data-step="3"]').click();
  await expect.poll(() => passoAtual(page)).toBe(3);
  expect(erros).toEqual([]);
});

test('nome digitado em Detalhes continua, mesmo recarregando ou saindo na hora', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 5);
  await irPara(page, 6);
  await page.locator('#det-nome').fill('Elandra');
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(JSON.parse(await textoGravado(page)).estado.personagem.nome).toBe('Elandra');
  await recarregarEContinuar(page);
  await expect(page.locator('#det-nome')).toHaveValue('Elandra');

  await page.locator('#det-nome').fill('Elandra II');
  await recarregarEContinuar(page);
  await expect(page.locator('#det-nome'), 'recarregar antes dos 200 ms').toHaveValue('Elandra II');

  await page.evaluate(() => {
    document.getElementById('det-nome').value = 'Elandra III';
    location.hash = 'personagens';
  });
  await expect(page.locator('#wizard-content')).toHaveCount(0);
  await page.evaluate(() => { location.hash = 'criar'; });
  await continuar(page).click();
  await expect(page.locator('#det-nome'), 'sair pelo app').toHaveValue('Elandra III');
  expect(erros).toEqual([]);
});

test('valor em edição no modo Manual entra no rascunho ao recarregar', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 3);
  await page.locator('[name="attr-mode"][value="manual"]').check();
  await page.locator('[data-manual-key="destreza"]').fill('17');
  await recarregarEContinuar(page);
  await expect(page.locator('[data-manual-key="destreza"]')).toHaveValue('17');
  expect(erros).toEqual([]);
});

test('a pergunta mostra espécie, classe, antecedente e passo, sem interpretar HTML', async ({ context }) => {
  const { page, erros } = await abrirComRascunhoAlterado(context, (r) => {
    r.estado.personagem.nome = '<img src=x onerror="window.__xss=1">';
  }, MAGO, 3);
  await expect(page.locator('#modal-titulo')).toHaveText('Continuar de onde parou?');
  for (const texto of ['Anão', 'Mago', 'Sábio', 'passo 4 de 7', '<img src=x']) {
    await expect(pergunta(page)).toContainText(texto);
  }
  await expect(page.locator('#modal-corpo')).toContainText('Começar outro personagem apaga');
  await expect(pergunta(page).locator('img')).toHaveCount(0);
  await continuar(page).click();
  await esperarPasso(page);
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();
  expect(erros).toEqual([]);
});

test('sem o passo Magias, a pergunta conta seis passos', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 4);
  await irPara(page, 6);
  await recarregarComRascunho(page);
  await expect(pergunta(page)).toContainText('passo 6 de 6');
});

test('espécie e antecedente ainda não escolhidos aparecem assim na pergunta', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await passoClasse(page, GUERREIRO);
  await recarregarComRascunho(page);
  await expect(pergunta(page).getByText('ainda não escolhido')).toHaveCount(1);
  await expect(pergunta(page).getByText('ainda não escolhida')).toHaveCount(1);
  await expect(pergunta(page)).toContainText('passo 1 de 6');
});

test('Começar outro personagem apaga o rascunho e abre a criação vazia', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 1);
  await recarregarComRascunho(page);
  await page.locator('#btn-rascunho-novo').click();
  await expect(page.locator('#modal-overlay')).toBeHidden();
  await expect(page.locator('#criador-falta')).toHaveText('Falta: classe');
  expect((await personagemEmCriacao(page)).especie).toBe('');
  expect(await textoGravado(page)).toBeNull();
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#criador-falta')).toHaveText('Falta: classe');
  await expect(page.locator('#modal-overlay')).toBeHidden();
  expect(erros).toEqual([]);
});

for (const [forma, fechar] of [
  ['pelo ×', (page) => page.locator('#modal-container .modal-fechar').click()],
  ['tocando fora', (page) => page.locator('#modal-overlay').click({ position: { x: 5, y: 5 } })],
]) {
  test(`fechar a pergunta ${forma} continua o rascunho`, async ({ context }) => {
    const { page, erros } = await abrirSite(context, '#criar');
    await preencherAte(page, GUERREIRO, 1);
    await recarregarComRascunho(page);
    await fechar(page);
    await esperarPasso(page);
    expect(await passoAtual(page)).toBe(1);
    expect((await personagemEmCriacao(page)).classe).toBe('Guerreiro');
    expect(erros).toEqual([]);
  });
}

test('com a pergunta aberta, nada grava nem apaga o rascunho', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 1);
  await recarregarComRascunho(page);
  const antes = await textoGravado(page);
  await pergunta(page).click();
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(await textoGravado(page)).toBe(antes);

  await test.step('recarregar', async () => {
    await recarregarComRascunho(page);
    expect(await textoGravado(page)).toBe(antes);
  });
  await test.step('sair da criação fecha a pergunta e não desenha a criação na outra tela', async () => {
    await page.evaluate(() => { location.hash = 'personagens'; });
    await expect(page.locator('#modal-overlay')).toBeHidden();
    await page.waitForTimeout(DEPOIS_DE_GRAVAR);
    await expect(page.locator('#wizard-content')).toHaveCount(0);
    expect(await textoGravado(page)).toBe(antes);
  });
  expect(erros).toEqual([]);
});

test('depois de criar o personagem, a criação não pergunta', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 6);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(await textoGravado(page), 'controle: havia rascunho').not.toBeNull();
  await page.locator('#btn-finalizar').click();
  await expect(page).toHaveURL(/#ficha\//);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(await textoGravado(page)).toBeNull();
  await page.evaluate(() => { location.hash = 'criar'; });
  await expect(page.locator('#criador-falta')).toHaveText('Falta: classe');
  await expect(page.locator('#modal-overlay')).toBeHidden();
  expect(erros).toEqual([]);
});

test('sair sem escolher classe não deixa rascunho', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await page.locator('[data-classe="Guerreiro"]').click();
  await page.locator('#modal-acoes .btn-secondary').click();
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#criador-falta')).toHaveText('Falta: classe');
  expect(await textoGravado(page)).toBeNull();
  expect(erros).toEqual([]);
});

test('escolha não confirmada no popup da classe não entra no rascunho', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await passoClasse(page, CLERIGO);
  await page.locator('#btn-alterar-classe').click();
  await page.locator('[data-escolha-classe][data-opcao="Taumaturgo"]').click();
  expect((await personagemEmCriacao(page)).escolhas_classe.ordem_divina, 'controle: a edição é viva').toEqual(['Taumaturgo']);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  await recarregarEContinuar(page);
  const p = await personagemEmCriacao(page);
  expect(p.ordem_divina).toBe('Protetor');
  expect(p.escolhas_classe.ordem_divina).toEqual(['Protetor']);
  expect(erros).toEqual([]);
});

test('antecedente que não existe mais vira pendência, sem sobras dele', async ({ context }) => {
  const { page, erros } = await abrirComRascunhoAlterado(context, (r) => {
    r.estado.personagem.antecedente = 'Antecedente Extinto';
  }, GUERREIRO, 3);
  await continuar(page).click();
  await esperarPasso(page);
  expect(await passoAtual(page)).toBe(3);
  await expect(page.locator('.wizard-step[data-step="2"]')).toHaveAccessibleName('Antecedente, falta preencher');
  const p = await personagemEmCriacao(page);
  expect([p.antecedente, p.talentos, p.bonus_antecedente]).toEqual(['', [], {}]);
  expect(p.classe).toBe('Guerreiro');
  await page.locator('.wizard-step[data-step="2"]').click();
  await expect(page.locator('#criador-falta')).toHaveText('Falta: antecedente');
  await passoAntecedente(page, GUERREIRO);
  await expect(page.locator('#criador-falta')).toHaveText('Tudo certo neste passo');
  expect(erros).toEqual([]);
});

test('classe que não existe mais volta ao primeiro passo, com espécie e antecedente mantidos', async ({ context }) => {
  const { page, erros } = await abrirComRascunhoAlterado(context, (r) => {
    r.estado.personagem.classe = 'Classe Extinta';
  }, GUERREIRO, 4);
  await continuar(page).click();
  await esperarPasso(page);
  expect(await passoAtual(page)).toBe(0);
  await expect(page.locator('#criador-falta')).toHaveText('Falta: classe');
  await expect(page.locator('.wizard-step[data-step="3"]')).toBeDisabled();
  const p = await personagemEmCriacao(page);
  expect([p.classe, p.especie, p.antecedente]).toEqual(['', 'Anão', 'Soldado']);
  await preencherAte(page, { ...GUERREIRO }, 0);
  await irPara(page, 3);
  expect(erros).toEqual([]);
});

test('texto corrompido na chave abre a criação vazia', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#home');
  await page.evaluate((chave) => localStorage.setItem(chave, '{"versao":1,'), CHAVE);
  await page.evaluate(() => { location.hash = 'criar'; });
  await expect(page.locator('#criador-falta')).toHaveText('Falta: classe');
  await expect(page.locator('#modal-overlay')).toBeHidden();
  expect(erros).toEqual([]);
});

test('a criação pela mesa oferece o mesmo rascunho', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 1);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  await page.evaluate(() => { location.hash = 'criar/mesa-inexistente'; });
  await expect(pergunta(page)).toContainText('Guerreiro');
  await continuar(page).click();
  await esperarPasso(page);
  expect(await passoAtual(page)).toBe(1);
  await expect(page).toHaveURL(/#criar\/mesa-inexistente$/);
});

test('rascunho com campos de formato errado abre sem erro', async ({ context }) => {
  const { page, erros } = await abrirComRascunhoAlterado(context, (r) => {
    r.passo = 99;
    r.visitados = 'todos';
    Object.assign(r.estado.personagem, {
      talentos: 'Alerta', inventario: null, atributos_base: 7, moedas: [], magias_conhecidas: { a: 1 },
      escolhas_talento: 3, iniciado_em_magia_instancias: 'x', idiomas: 5, nome: { a: 1 },
    });
    r.estado.escolhas.pericias_classe_sel = 'Atletismo';
    r.estado.escolhas.stdAssign = [];
  });
  await expect(pergunta(page)).toContainText('passo 1 de 6');
  await continuar(page).click();
  await esperarPasso(page);
  const p = await personagemEmCriacao(page);
  expect([p.classe, p.especie, p.inventario, p.nome]).toEqual(['Guerreiro', 'Anão', [], '']);
  expect(erros).toEqual([]);
});

test('passo que o personagem não tem abre no anterior a ele', async ({ context }) => {
  const { page, erros } = await abrirComRascunhoAlterado(context, (r) => { r.passo = 5; });
  await expect(pergunta(page)).toContainText('passo 5 de 6');
  await continuar(page).click();
  await esperarPasso(page);
  expect(await passoAtual(page)).toBe(4);
  expect(erros).toEqual([]);
});

test('espécies que não carregaram não apagam a espécie nem o rascunho', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 1);
  await context.route('**/origens/especies.json', (rota) => rota.abort());
  await recarregarEContinuar(page);
  await expect(page.locator('#btn-recarregar-especies')).toBeVisible();
  expect((await personagemEmCriacao(page)).especie).toBe('Anão');
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(JSON.parse(await textoGravado(page)).estado.personagem.especie).toBe('Anão');

  await context.unroute('**/origens/especies.json');
  await page.locator('#btn-recarregar-especies').click();
  await expect(page.locator('.selecao-resumo')).toContainText('Anão');
  await expect(page.locator('#criador-falta')).toHaveText('Tudo certo neste passo');
});

test('antecedentes que não carregaram não apagam os idiomas em Detalhes', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 6);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  const antes = await personagemEmCriacao(page);
  expect(antes.idiomas).toHaveLength(3);
  await context.route('**/origens/antecedentes.json', (rota) => rota.abort());
  await recarregarEContinuar(page);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  const { personagem } = JSON.parse(await textoGravado(page)).estado;
  expect(personagem.idiomas).toEqual(antes.idiomas);
  expect(personagem.antecedente).toBe('Soldado');
  expect(personagem.talentos).toEqual(antes.talentos);
});

test('classe que não carregou mantém o rascunho e oferece tentar de novo', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 1);
  await context.route('**/classes/guerreiro.json', (rota) => rota.abort());
  await recarregarComRascunho(page);
  const antes = await textoGravado(page);
  await continuar(page).click();
  await expect(page.locator('#app-content')).toContainText('continua guardada');
  await page.locator('#app-content .info-box').click();
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(await textoGravado(page)).toBe(antes);
  await page.locator('#btn-recarregar-rascunho').click();
  await expect(page.locator('#btn-recarregar-rascunho')).toBeVisible();
  expect(await textoGravado(page)).toBe(antes);

  await context.unroute('**/classes/guerreiro.json');
  await page.locator('#btn-recarregar-rascunho').click();
  await esperarPasso(page);
  expect(await passoAtual(page)).toBe(1);
  expect(JSON.parse(await estado(page))).toMatchObject({ classeData: 'Guerreiro', personagem: { especie: 'Anão' } });
});

test('com as notas de versão abertas, a pergunta espera elas fecharem', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 0);
  await page.evaluate(() => localStorage.setItem('dnd_versao_vista', '0.0.1'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#modal-titulo')).toHaveText('Notas de versão');
  await page.waitForLoadState('networkidle');
  await expect(pergunta(page)).toHaveCount(0);
  await page.locator('#modal-container .modal-fechar').click();
  await expect(pergunta(page)).toBeVisible();
  await continuar(page).click();
  await esperarPasso(page);
  expect(erros).toEqual([]);
});

test('sem espaço para o rascunho, a criação funciona até o fim, sem erro', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await encherArmazenamento(page, [CHAVE]);
  await preencherAte(page, GUERREIRO, 6);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(await page.evaluate(() => window.__recusas), 'controle: a gravação foi tentada').toBeGreaterThan(0);
  await expect(page.locator('.toast')).toHaveCount(0);
  await page.locator('#btn-finalizar').click();
  await expect(page).toHaveURL(/#ficha\//);
  expect(erros).toEqual([]);
});

test('se a ficha não cabe, avisa, não altera a criação e devolve o rascunho', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, CLERIGO, 6);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  const antes = JSON.parse(await estado(page));
  const rascunho = JSON.parse(await textoGravado(page));
  await encherArmazenamento(page, ['dnd_personagens']);
  await page.locator('#btn-finalizar').click();
  await expect.poll(() => lerToastErro(page)).toContain('Não foi possível salvar o personagem');
  await expect(page).toHaveURL(/#criar$/);
  expect(JSON.parse(await estado(page))).toEqual(antes);
  expect(JSON.parse(await textoGravado(page))).toEqual(rascunho);
});

test('depois de a ficha não caber, a trilha, a linha e o rascunho continuam acompanhando', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, CLERIGO, 6);
  await encherArmazenamento(page, ['dnd_personagens']);
  await page.locator('#btn-finalizar').click();
  await expect.poll(() => page.evaluate(() => window.__recusas)).toBeGreaterThan(0);
  await page.locator('#det-nome').fill('');
  await expect(page.locator('#criador-falta')).toHaveText('Falta: nome');
  await expect(page.locator('.wizard-step.active')).toHaveAccessibleName('Detalhes, falta preencher');
  await page.locator('#det-nome').fill('Irmã Vela');
  await expect(page.locator('#criador-falta')).toHaveText('Anão Clérigo, Criminoso. PV 11');
  await expect.poll(async () => JSON.parse(await textoGravado(page))?.estado.personagem.nome).toBe('Irmã Vela');
});

test('tentar criar de novo depois da falha não repete proficiências', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, CLERIGO, 6);
  await encherArmazenamento(page, ['dnd_personagens']);
  await page.locator('#btn-finalizar').click();
  await expect.poll(() => page.evaluate(() => window.__recusas)).toBeGreaterThan(0);
  await liberarArmazenamento(page);
  await page.locator('#btn-finalizar').click();
  await expect(page).toHaveURL(/#ficha\//);
  expect((await personagemSalvo(page)).proficiencias_extra).toEqual(['Armas Marciais', 'Armadura Pesada']);
  expect(await textoGravado(page)).toBeNull();
});

test('se a ficha só cabe sem o rascunho, o espaço dele é liberado e a criação conclui', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, CLERIGO, 6);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  await encherArmazenamento(page, ['dnd_personagens'], CHAVE);
  await page.locator('#btn-finalizar').click();
  await expect(page).toHaveURL(/#ficha\//);
  await expect(page.locator('.toast.error')).toHaveCount(0);
  expect((await personagemSalvo(page)).proficiencias_extra).toEqual(['Armas Marciais', 'Armadura Pesada']);
  expect(erros).toEqual([]);
});

test('rascunho de um personagem já criado em outra aba não sobrescreve a ficha', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 6);
  await page.evaluate(async () => {
    const wizard = await import(new URL('./js/creator/wizard.js', location.href).href);
    const store = await import(new URL('./js/store.js', location.href).href);
    store.salvarPersonagem({ ...structuredClone(wizard.personagem), nome: 'Da outra aba' });
  });
  await page.locator('#btn-finalizar').click();
  await expect(page).toHaveURL(/#ficha\//);
  const nomes = await page.evaluate(() => JSON.parse(localStorage.getItem('dnd_personagens')).map((p) => p.nome));
  expect(nomes).toEqual(['Da outra aba', 'Guerreiro de Referência']);
  expect(erros).toEqual([]);
});

/** Abre outra aba na criação, no mesmo aparelho, e continua o rascunho. */
async function outraAbaContinuando(context, page) {
  const nova = await context.newPage();
  await nova.goto(page.url(), { waitUntil: 'domcontentloaded' });
  await continuar(nova).click();
  await esperarPasso(nova);
  return nova;
}

/** Simula a página oculta ou visível e dispara visibilitychange. */
function mudarVisibilidade(page, estadoDaPagina) {
  return page.evaluate((valor) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => valor });
    document.dispatchEvent(new Event('visibilitychange'));
  }, estadoDaPagina);
}

for (const [saida, sair] of [
  ['a página é fechada', (page) => page.goto('about:blank')],
  ['ela vai para outra tela', (page) => page.evaluate(() => { location.hash = 'personagens'; })],
  ['ela é ocultada', (page) => mudarVisibilidade(page, 'hidden')],
  ['há um toque sem mudança', (page) => page.locator('#wizard-content h3').first().click()],
]) {
  test(`aba sem mudança não sobrescreve o rascunho mais novo de outra quando ${saida}`, async ({ context }) => {
    const { page: parada } = await abrirSite(context, '#criar');
    await preencherAte(parada, GUERREIRO, 2);
    await parada.waitForTimeout(DEPOIS_DE_GRAVAR);
    const nova = await outraAbaContinuando(context, parada);
    await irPara(nova, 3);
    await PASSOS[3](nova, GUERREIRO);
    await nova.waitForTimeout(DEPOIS_DE_GRAVAR);
    const maisNovo = await textoGravado(nova);
    expect(JSON.parse(maisNovo).passo, 'controle: a aba nova gravou').toBe(3);
    await sair(parada);
    await nova.waitForTimeout(DEPOIS_DE_GRAVAR);
    expect(await textoGravado(nova)).toBe(maisNovo);
  });
}

test('aba sem mudança não ressuscita o rascunho de um personagem já criado; com mudança, grava', async ({ context }) => {
  const { page: parada } = await abrirSite(context, '#criar');
  await preencherAte(parada, GUERREIRO, 6);
  await parada.waitForTimeout(DEPOIS_DE_GRAVAR);
  const nova = await outraAbaContinuando(context, parada);
  await nova.locator('#btn-finalizar').click();
  await expect(nova).toHaveURL(/#ficha\//);
  await parada.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await mudarVisibilidade(parada, 'hidden');
  await nova.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(await textoGravado(nova)).toBeNull();

  await parada.locator('#det-nome').fill('Outra escolha');
  await expect.poll(async () => JSON.parse(await textoGravado(nova))?.estado.personagem.nome).toBe('Outra escolha');
});

test('nenhum passo muda o estado sozinho: aba parada no Magias ou em Atributos não regrava', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  for (let passo = 0; passo < PASSOS.length; passo++) {
    await irPara(page, passo);
    await PASSOS[passo](page, MAGO);
    await esperarPasso(page);
    await page.waitForTimeout(DEPOIS_DE_GRAVAR);
    await page.evaluate((chave) => localStorage.removeItem(chave), CHAVE);
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
    expect(await textoGravado(page), `passo ${passo}`).toBeNull();
  }
});

test('continuar um rascunho que outra aba já concluiu não o regrava ao abrir', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 2);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  await recarregarComRascunho(page);
  await page.evaluate((chave) => localStorage.removeItem(chave), CHAVE);
  await continuar(page).click();
  await esperarPasso(page);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(await textoGravado(page)).toBeNull();
});

test('página oculta grava o campo em edição e mantém o foco nele', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 6);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  await page.evaluate(() => {
    const campo = document.getElementById('det-nome');
    campo.focus();
    campo.value = 'Antes de trocar de app';
  });
  await mudarVisibilidade(page, 'visible');
  expect(JSON.parse(await textoGravado(page)).estado.personagem.nome).toBe('Guerreiro de Referência');
  await mudarVisibilidade(page, 'hidden');
  expect(JSON.parse(await textoGravado(page)).estado.personagem.nome).toBe('Antes de trocar de app');
  await expect(page.locator('#det-nome')).toBeFocused();
});

test('a ordem dos itens arrastados entra no rascunho', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 4);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  const nomes = async () => JSON.parse(await textoGravado(page)).estado.personagem.inventario.map((i) => i.nome);
  const antes = await nomes();
  // Eventos sintéticos: o arraste real também gera cliques, que gravariam por outro caminho.
  await page.evaluate(() => {
    const itens = document.querySelectorAll('#lista-inventario .inv-item');
    const dataTransfer = new DataTransfer();
    itens[3].dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer }));
    itens[1].dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
  });
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  const esperado = await page.evaluate(async () => {
    const wizard = await import(new URL('./js/creator/wizard.js', location.href).href);
    return wizard.personagem.inventario.map((i) => i.nome);
  });
  expect(esperado, 'controle: a ordem mudou').not.toEqual(antes);
  expect(await nomes()).toEqual(esperado);
  expect(erros).toEqual([]);
});

/** Atrasa a leitura do arquivo da foto até `window.__soltarFoto()`. */
function segurarFoto(page) {
  return page.evaluate(() => {
    const original = FileReader.prototype.readAsDataURL;
    FileReader.prototype.readAsDataURL = function (arquivo) {
      window.__soltarFoto = () => original.call(this, arquivo);
    };
  });
}

const FOTO = {
  name: 'f.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'),
};

test('foto que termina de carregar depois entra no rascunho', async ({ context }) => {
  const { page, erros } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 6);
  await segurarFoto(page);
  await page.locator('#det-imagem-input').setInputFiles(FOTO);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(JSON.parse(await textoGravado(page)).estado.personagem.imagem, 'controle: ainda sem foto').toBeFalsy();
  await page.evaluate(() => window.__soltarFoto());
  await expect(page.locator('#det-imagem-preview img')).toBeVisible();
  await expect.poll(async () => JSON.parse(await textoGravado(page)).estado.personagem.imagem).toMatch(/^data:image/);
  expect(erros).toEqual([]);
});

test('foto que termina depois de começar outro personagem não vai para ele', async ({ context }) => {
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 6);
  await segurarFoto(page);
  await page.locator('#det-imagem-input').setInputFiles(FOTO);
  await page.evaluate(() => { location.hash = 'personagens'; });
  await expect(page.locator('#wizard-content')).toHaveCount(0);
  await page.evaluate(() => { location.hash = 'criar'; });
  await page.locator('#btn-rascunho-novo').click();
  await esperarPasso(page);
  await page.evaluate(() => window.__soltarFoto());
  await page.waitForTimeout(500);
  expect((await personagemEmCriacao(page)).imagem).toBeFalsy();
});

for (const [caso, sempre] of [['só enquanto há rascunho', false], ['sempre', true]]) {
  test(`conectado, com a fila da nuvem sem espaço ${caso}, a ficha é criada${sempre ? '' : ' e enfileirada'}`, async ({ context }) => {
    await instalarFirebaseFalso(context);
    // O login inicia pelas telas da conta.
    const { page } = await abrirSite(context);
    await expect.poll(() => page.evaluate(async () => {
      const auth = await import(new URL('./js/auth.js', location.href).href);
      return auth.getUsuario()?.uid;
    })).toBe('u-teste');
    await page.evaluate(() => { location.hash = 'criar'; });
    await preencherAte(page, GUERREIRO, 6);
    await page.waitForTimeout(DEPOIS_DE_GRAVAR);
    await page.evaluate(([chave, falharSempre]) => {
      const original = Storage.prototype.setItem;
      window.__fila = [];
      window.__recusas = 0;
      Storage.prototype.setItem = function (nome, valor) {
        if (nome === 'dnd_sync_queue') {
          if (falharSempre || this.getItem(chave) !== null) {
            window.__recusas += 1;
            throw new DOMException('cheio', 'QuotaExceededError');
          }
          window.__fila.push(valor);
        }
        original.call(this, nome, valor);
      };
    }, [CHAVE, sempre]);
    await page.locator('#btn-finalizar').click();
    await expect(page).toHaveURL(/#ficha\//);
    const id = page.url().split('/').pop();
    expect(await page.evaluate(() => window.__recusas), 'controle: a fila recusou').toBeGreaterThan(0);
    const filas = await page.evaluate(() => window.__fila);
    expect(filas.some((texto) => texto.includes(id))).toBe(!sempre);
    await expect(page.locator('.toast.error')).toHaveCount(0);
    expect(await textoGravado(page)).toBeNull();
  });
}

test('rascunho adulterado não executa HTML nem derruba passo algum', async ({ context }) => {
  test.setTimeout(120_000);
  const X = '<img src=x onerror="window.__xss=1">';
  const escolhas = (r) => r.estado.escolhas;
  const casos = {
    personagem: (r) => {
      const p = r.estado.personagem;
      p.inventario[0] = { nome: X, tipo: 'arma', quantidade: X, dados: { categoria: X, dano: X, maestria: X, custo: X, peso: X, propriedades: X } };
      p.inventario[1] = { nome: X, tipo: 'armadura', quantidade: 2, dados: { categoria: X, ca: X, requisito_forca: X, furtividade: X, custo: X } };
      p.inventario[2] = { nome: X, tipo: 'equipamento', quantidade: 1, descricao: X, dados: { custo: X, peso: X } };
      p.moedas = { po: `${X}"${X}`, pp: null };
      p.ordem_divina = X;
      p.escolhas_classe = { estilo_luta: [X] };
      p.tracos_escolhidos = [X];
      p.atributos = { forca: X };
      p.bonus_antecedente = { forca: X, destreza: { a: 1 } };
      p.iniciado_em_magia_instancias = [null, 3, { lista: 'Mago' }];
      p.grimorio = [null, 5];
    },
    manual: (r) => { Object.assign(escolhas(r), { attrMode: 'manual', manualValores: { forca: X } }); },
    'manual sem valores': (r) => {
      r.estado.personagem.atributos_base = { forca: X };
      Object.assign(escolhas(r), { attrMode: 'manual', manualValores: X });
    },
    compra: (r) => { Object.assign(escolhas(r), { attrMode: 'pointbuy', pbValues: { forca: X } }); },
    padrao: (r) => { escolhas(r).stdAssign = { forca: X, destreza: { a: 1 } }; },
    rolagem: (r) => {
      Object.assign(escolhas(r), {
        attrMode: 'rolagem', rolagemValores: { forca: X }, rolagemAssign: { forca: X },
        rolagemDados: { forca: X, destreza: { dados: [X] }, carisma: { dados: X } },
      });
    },
    'rolagem sem dados': (r) => { Object.assign(escolhas(r), { attrMode: 'rolagem', rolagemValores: { forca: 12 }, rolagemDados: 'x' }); },
  };
  const { page, erros } = await abrirSite(context, '#criar');
  const falhas = [];
  page.on('console', (m) => { if (m.type() === 'error' && /Falha ao desenhar/.test(m.text())) falhas.push(m.text()); });
  await preencherAte(page, GUERREIRO, 6);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  const bom = await textoGravado(page);
  for (const [nome, mudar] of Object.entries(casos)) {
    await page.evaluate(() => { location.hash = 'personagens'; });
    await expect(page.locator('#wizard-content')).toHaveCount(0);
    const r = JSON.parse(bom);
    mudar(r);
    await page.evaluate(([chave, texto]) => localStorage.setItem(chave, texto), [CHAVE, JSON.stringify(r)]);
    await page.evaluate(() => { location.hash = 'criar'; });
    await continuar(page).click();
    await esperarPasso(page);
    for (const passo of [0, 1, 2, 3, 4, 6]) {
      await page.locator(`.wizard-step[data-step="${passo}"]`).click();
      await esperarPasso(page);
      await expect(page.locator('#wizard-content'), `${nome}, passo ${passo}`).not.toContainText(/NaN|undefined|\[object/);
      if (nome === 'personagem' && passo === 4) {
        for (const item of [0, 1, 2]) {
          await page.locator(`[data-info-inv="${item}"]`).click();
          await expect(page.locator('#modal-corpo')).toContainText('<img src=x');
          await page.locator('.modal-fechar').click();
        }
      }
    }
    await expect(page.locator('#app-content img[src="x"], #modal-overlay img[src="x"]'), nome).toHaveCount(0);
    expect(await page.evaluate(() => window.__xss), nome).toBeUndefined();
  }
  expect(falhas).toEqual([]);
  expect(erros).toEqual([]);
});

test('sair da conta apaga o rascunho, e a criação aberta em outra aba não o devolve', async ({ context }) => {
  await instalarFirebaseFalso(context, { logado: false });
  const { page: criacao } = await abrirSite(context, '#criar');
  await preencherAte(criacao, GUERREIRO, 6);
  await criacao.waitForTimeout(DEPOIS_DE_GRAVAR);
  const inicial = await context.newPage();
  await inicial.goto(criacao.url().replace('#criar', ''), { waitUntil: 'domcontentloaded' });

  await inicial.locator('#btn-login-google').click();
  await expect(inicial.locator('#btn-logout')).toBeVisible();
  expect(await textoGravado(inicial), 'entrar não apaga').not.toBeNull();
  // Sessão que termina sem o jogador pedir.
  await inicial.evaluate(async () => (await import(new URL('./js/auth.js', location.href).href)).logout());
  await expect(inicial.locator('#btn-login-google')).toBeVisible();
  expect(await textoGravado(inicial), 'sessão encerrada sem pedido não apaga').not.toBeNull();

  await inicial.locator('#btn-login-google').click();
  await inicial.locator('#btn-logout').click();
  await expect(inicial.locator('#btn-login-google')).toBeVisible();
  await expect.poll(() => textoGravado(inicial)).toBeNull();
  await criacao.goto('about:blank');
  await inicial.waitForTimeout(DEPOIS_DE_GRAVAR);
  expect(await textoGravado(inicial)).toBeNull();
});

test('se a saída da conta falha, o rascunho continua; a saída seguinte o apaga', async ({ context }) => {
  await instalarFirebaseFalso(context);
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 2);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  const gravado = await textoGravado(page);
  await page.evaluate(() => { location.hash = ''; });
  await expect(page.locator('#btn-logout')).toBeVisible();

  await page.evaluate(() => { window.__fb.recusarSaida = true; });
  await page.locator('#btn-logout').click();
  await expect(page.locator('.toast.error')).toHaveText(/Erro ao desconectar/);
  await expect(page.locator('#btn-logout'), 'continua conectado').toBeVisible();
  expect(await textoGravado(page)).toBe(gravado);

  await page.evaluate(() => { window.__fb.recusarSaida = false; });
  await page.locator('#btn-logout').click();
  await expect(page.locator('#btn-login-google')).toBeVisible();
  await expect.poll(() => textoGravado(page)).toBeNull();
});

test('a criação aberta enquanto a saída da conta termina não devolve o rascunho', async ({ context }) => {
  await instalarFirebaseFalso(context);
  const { page } = await abrirSite(context, '#criar');
  await preencherAte(page, GUERREIRO, 2);
  await page.waitForTimeout(DEPOIS_DE_GRAVAR);
  await page.evaluate(() => {
    window.__fb.esperarSaida = new Promise((resolve) => { window.__sair = resolve; });
    location.hash = '';
  });
  await page.locator('#btn-logout').click();
  await page.evaluate(() => { location.hash = 'criar'; });
  await continuar(page).click();
  await esperarPasso(page);
  expect(await textoGravado(page), 'a saída ainda não terminou').not.toBeNull();

  await page.evaluate(() => window.__sair());
  await expect.poll(() => textoGravado(page)).toBeNull();
  await page.evaluate(() => { location.hash = 'personagens'; });
  await expect(page.locator('#wizard-content')).toHaveCount(0);
  expect(await textoGravado(page), 'sair da criação').toBeNull();
  await page.reload({ waitUntil: 'domcontentloaded' });
  expect(await textoGravado(page), 'recarregar').toBeNull();
});

test('item do rascunho com campos que não são texto abre o popup de detalhes', async ({ context }) => {
  const { page, erros } = await abrirComRascunhoAlterado(context, (r) => {
    const arma = { categoria: 'Armas Simples', dano: '1d4', custo: '2 PO', peso: '0,5 kg' };
    r.estado.personagem.inventario = [
      { nome: 'Propriedades em lista', tipo: 'arma', quantidade: 1, dados: { ...arma, propriedades: ['Leve'], maestria: 'Ágil' } },
      { nome: 'Propriedades em objeto', tipo: 'arma', quantidade: 1, dados: { ...arma, propriedades: { a: 1 } } },
      { nome: 'Maestria em número', tipo: 'arma', quantidade: 1, dados: { ...arma, propriedades: 'Leve', maestria: 7 } },
      { nome: 'Descrição em número', tipo: 'equipamento', quantidade: 1, descricao: 7 },
      { nome: 'Arma com categoria em número', tipo: 'arma', quantidade: 1, dados: { ...arma, categoria: 7 } },
      { nome: 7, tipo: 'armadura', quantidade: 1, dados: { categoria: { a: 1 }, ca: '11' } },
    ];
    r.passo = 4;
    r.visitados = [0, 1, 2, 3, 4];
  });
  await continuar(page).click();
  await esperarPasso(page);
  const nomes = ['Propriedades em lista', 'Propriedades em objeto', 'Maestria em número', 'Descrição em número',
    'Arma com categoria em número', '7'];
  for (const [i, nome] of nomes.entries()) {
    await page.locator(`[data-info-inv="${i}"]`).click();
    await expect(page.locator('#modal-overlay'), nome).toBeVisible();
    await expect(page.locator('#modal-titulo')).toHaveText(nome);
    await page.locator('.modal-fechar').click();
  }
  expect(erros).toEqual([]);
});
