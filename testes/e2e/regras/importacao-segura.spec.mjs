// ============================================================
// Vigia da importação: envenena a ficha campo a campo e falha se
// algum valor executar código ao passar pelas telas.
// ============================================================
import { test, expect } from '@playwright/test';
import { abrirSite, NOVO, ATRIBUTOS_REGRAS, abrirModalLevelUp } from './helpers-regras.mjs';
import { conjuradorPreparado } from '../fixtures.mjs';

const MARCADOR = `"'><img src=x onerror="window.__xss=1">`;
const FATIAS = 8;
const RECUSAVEIS = ['id', 'nome', 'nivel', 'atributos'];
const BASES = ['Guerreiro', 'Mago'];
// Alvos de popup de cada ficha-base: cartões de item e linha de magia personalizada.
const ALVOS = { Guerreiro: { itens: 5, magia: false }, Mago: { itens: 0, magia: true } };

/** Monta o que a ficha-base acrescenta sobre `criarPersonagemVazio()`. */
function camposDaBase(base) {
  if (base === 'Guerreiro') {
    /** Monta um item de inventário com os `dados` do tipo. */
    const item = (nome, tipo, dados) => ({ nome, tipo, quantidade: 1, descricao: 'Item de teste', dados });
    return {
      nome: 'Guerreiro vigiado', classe: 'Guerreiro', especie: 'Humano', antecedente: 'Soldado', nivel: 5,
      atributos: ATRIBUTOS_REGRAS, pv_max: 40, pv_atual: 40, talentos: ['Alerta'], condicoes: ['Envenenado'],
      inventario: [
        item('Corda', 'equipamento', { custo: '1 PO', peso: '1 kg' }),
        item('Espada Longa', 'arma', { custo: '15 PO', peso: '1,5 kg', dano: '1d8', tipo_dano: 'cortante',
          categoria: 'Marcial', maestria: 'Drenar', requisito_forca: '13', furtividade: 'Desvantagem' }),
        item('Cota de Malha', 'armadura', { custo: '75 PO', peso: '27,5 kg', ca: '16',
          categoria: 'Pesada', maestria: 'Nenhuma', requisito_forca: '13', furtividade: 'Desvantagem' }),
        item('Lâmina da Casa', 'customizado', { categoria: 'Marcial', dano: '1d6', preco: '10 PO', raridade: 'Comum' }),
        // Item com cargas e usos: os números dele vão ao cartão do inventário.
        {
          ...item('Varinha da Casa', 'equipamento', {
            recursos: {
              cargas: { max: 7, recupera: '1d6+1', ultima_carga: null },
              usos: [{ nome: 'Teia', max: 1, recupera: 'amanhecer' }],
            },
            magias: [{ nome: 'Mísseis Mágicos', circulo_base: 1, custo: { cargas: 1, cargas_max: 3 } }],
          }),
          equipado: true, estado_recursos: { cargas: 7, usos: { Teia: 0 } },
        },
      ],
    };
  }
  return {
    ...conjuradorPreparado('Mago'),
    // Necromante com familiar e morto-vivo: os PV deles vão aos cartões da ficha.
    subclasse: 'Necromante',
    recursos: {
      familiar: { forma: 'Gato', tipo: 'Feérico', especial: false, pv_max: 2, pv_atual: 2, situacao: 'ativo' },
      mago: { subclasses: { necromante: { fortalecer_usado: false, mortos_vivos: [
        { id: 'mv1', nome: 'Esqueleto', pv_max: 20, pv_atual: 20, pv_temporarios: 5, dados_de_vida: 2 },
      ] } } },
    },
    magias_customizadas: [{
      nome: 'Faísca da Casa', circulo: 1, escola: 'Evocação', tempo_conjuracao: 'Ação', alcance: '9 metros',
      componentes: 'V, S', duracao: '8 horas', descricao: 'Magia de teste', dano: '1d6', ritual: false,
      circulo_superior: '+1d6 por círculo', conjuracao_circulo: '1', fonte: 'Casa', classes: ['Mago'],
    }],
    efeitos_magicos: [{
      nome: 'Faísca da Casa', tipo: 'magia_ativa', concentracao: false, circulo: 1,
      duracao: '8 horas', rotulo: 'Ativa: 8 horas',
    }],
  };
}

/** Cria a ficha-base dentro da página, a partir do personagem vazio do app. */
function montarFicha(page, base) {
  return page.evaluate(async ({ campos, id }) => {
    const store = await import(new URL('./js/store.js', location.href).href);
    return Object.assign(store.criarPersonagemVazio(), campos, { id });
  }, { campos: camposDaBase(base), id: `alvo-${base.toLowerCase()}` });
}

/** Lista os caminhos (com ponto) de cada campo de 1º nível, lista e folha da ficha, fora `classes`. */
function camposEnvenenaveis(ficha) {
  const caminhos = new Set();
  /** Registra o caminho do valor e desce nos filhos dele. */
  const descer = (valor, caminho) => {
    const objeto = valor !== null && typeof valor === 'object';
    if (!objeto || Array.isArray(valor) || !caminho.includes('.')) caminhos.add(caminho);
    if (objeto) for (const [k, v] of Object.entries(valor)) descer(v, `${caminho}.${k}`);
  };
  for (const [k, v] of Object.entries(ficha)) if (k !== 'classes') descer(v, k);
  return [...caminhos];
}

/** Devolve cópia da ficha com o marcador no caminho dado (lista recebe `[marcador]`). */
function envenenar(ficha, caminho) {
  const copia = structuredClone(ficha);
  const partes = caminho.split('.');
  const ultima = partes.pop();
  const alvo = partes.reduce((o, k) => o[k], copia);
  alvo[ultima] = Array.isArray(alvo[ultima]) ? [MARCADOR] : MARCADOR;
  return copia;
}

/** Abre o app com a rede externa bloqueada e a impressão desligada. */
async function prepararPagina(context) {
  await context.route((u) => !u.href.startsWith('http://127.0.0.1'), (r) => r.abort());
  await context.addInitScript(() => { window.print = () => {}; });
  const { page } = await abrirSite(context);
  return page;
}

/** Recarrega o app do zero, sem dados salvos. */
async function recomecar(page) {
  await page.goto('about:blank');
  await page.goto(NOVO);
  await page.waitForSelector('#app-content > *', { state: 'attached' });
  await page.evaluate(() => localStorage.clear());
}

/** Espera o seletor chegar ao estado pedido; devolve false se a tela não o desenhou. */
function apareceu(page, seletor, state = 'attached') {
  return page.waitForSelector(seletor, { state, timeout: 5_000 }).then(() => true, () => false);
}

/** Espera as imagens terminarem (é quando `onerror` dispara) e diz se o marcador executou. */
async function executou(page) {
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 5_000 })
    .catch(() => {});
  await page.waitForTimeout(150);
  return page.evaluate(() => window.__xss === 1);
}

/** Clica pelo DOM no primeiro elemento do seletor; devolve false se não existe. */
function clicar(page, seletor) {
  return page.evaluate((s) => {
    const el = document.querySelector(s);
    el?.click();
    return !!el;
  }, seletor);
}

/** Conta as entradas-objeto de uma lista da ficha (lista envenenada não tem nenhuma). */
function objetosDe(lista) {
  return Array.isArray(lista) ? lista.filter((v) => v !== null && typeof v === 'object').length : 0;
}

/**
 * Passa a ficha salva por lista, ficha, popups de todos os itens, magia personalizada e impressão.
 * @returns {Promise<{executou: string[], ausentes: string[]}>} telas que executaram e telas não desenhadas
 */
async function percorrerTelas(page, ficha, base, envenenado = '') {
  const resultado = { executou: [], ausentes: [] };
  /** Registra a tela não desenhada e a que executou o marcador. */
  const conferir = async (tela, desenhou) => {
    if (!desenhou) resultado.ausentes.push(tela);
    if (await executou(page)) {
      resultado.executou.push(tela);
      await page.evaluate(() => { window.__xss = 0; });
    }
  };

  await page.evaluate(() => { location.hash = '#personagens'; });
  await conferir('lista', await apareceu(page, '.char-card'));

  await page.evaluate((h) => { location.hash = h; }, `#ficha/${encodeURIComponent(ficha.id)}`);
  const temFicha = await apareceu(page, '#btn-print');
  await conferir('ficha', temFicha);
  if (!temFicha) return resultado;

  // Percorre os alvos declarados em ALVOS. Exceção: envenenar o contêiner ou a entrada inteira
  // (`inventario`, `inventario.N`, idem magia) remove o alvo de propósito, e a falta não reprova.
  const removido = (lista, i) => envenenado === lista || envenenado === `${lista}.${i}`;

  // O popup do item é um modal.
  for (let i = 0; i < ALVOS[base].itens; i++) {
    const tela = `popup do item ${i}`;
    const seletor = `[data-info-inv-sheet="${i}"]`;
    const abriu = await apareceu(page, seletor) && await clicar(page, seletor)
      && await apareceu(page, '#modal-overlay', 'visible');
    await conferir(tela, abriu || removido('inventario', i));
    await page.evaluate(() => window.fecharModalTodos());
  }

  // A magia personalizada se expande na própria linha.
  if (ALVOS[base].magia) {
    const seletor = '.magia-item[data-magia-custom-index]';
    const abriu = await apareceu(page, seletor) && await clicar(page, seletor)
      && await apareceu(page, `${seletor}.expandida`);
    await conferir('popup da magia', abriu || removido('magias_customizadas', 0));
  }

  // `#btn-print` gera o PDF e o entrega por download.
  const baixou = page.waitForEvent('download', { timeout: 5_000 }).then(() => true, () => false);
  await clicar(page, '#btn-print');
  await conferir('impressão', await baixou);
  return resultado;
}

test.describe('importação segura de fichas', () => {
  test('as fichas-base desenham todas as telas e há campos para medir', async ({ context }) => {
    const page = await prepararPagina(context);
    for (const base of BASES) {
      await recomecar(page);
      const ficha = await montarFicha(page, base);
      if (base === 'Guerreiro') expect(camposEnvenenaveis(ficha).length).toBeGreaterThan(80);
      expect(objetosDe(ficha.inventario), `${base}: itens`).toBe(ALVOS[base].itens);
      expect(objetosDe(ficha.magias_customizadas) > 0, `${base}: magia personalizada`).toBe(ALVOS[base].magia);
      await page.evaluate((f) => localStorage.setItem('dnd_personagens', JSON.stringify([f])), ficha);
      expect(await percorrerTelas(page, ficha, base), base).toEqual({ executou: [], ausentes: [] });
    }
  });

  for (const base of BASES) {
    for (let fatia = 0; fatia < FATIAS; fatia++) {
      test(`ficha importada não executa código: ${base}, fatia ${fatia + 1}/${FATIAS}`, async ({ context }) => {
        test.setTimeout(240_000);
        const page = await prepararPagina(context);
        const ficha = await montarFicha(page, base);
        const caminhos = camposEnvenenaveis(ficha).filter((_, i) => i % FATIAS === fatia);
        const executaram = [];
        const recusados = [];
        const semTela = [];

        for (const caminho of caminhos) {
          const envenenada = envenenar(ficha, caminho);
          await recomecar(page);
          const importou = await page.evaluate(async (json) => {
            const store = await import(new URL('./js/store.js', location.href).href);
            return store.importarPersonagensDetalhado(json).importados.length === 1;
          }, JSON.stringify([envenenada]));
          if (!importou) { recusados.push(caminho); continue; }
          const r = await percorrerTelas(page, envenenada, base, caminho);
          if (r.executou.length) {
            executaram.push(caminho);
            console.log(`EXECUTOU ${base} ${caminho} [${r.executou.join(', ')}]`);
          }
          // Única exceção: o roteador não abre `id` envenenado, então só a lista é medida.
          const ausentes = caminho === 'id' ? r.ausentes.filter((t) => t !== 'ficha') : r.ausentes;
          if (ausentes.length) {
            semTela.push(`${caminho} [${ausentes.join(', ')}]`);
            console.log(`SEM TELA ${base} ${caminho} [${ausentes.join(', ')}]`);
          }
        }

        expect.soft(recusados.filter((c) => !RECUSAVEIS.includes(c)), 'campos recusados na importação').toEqual([]);
        expect.soft(semTela, 'campos com tela não desenhada (sem medição)').toEqual([]);
        expect(executaram, 'campos que executaram código').toEqual([]);
      });
    }
  }

  /** Importa a ficha-base de Guerreiro com os campos dados e abre a tela da ficha. */
  async function abrirImportada(context, campos) {
    const page = await prepararPagina(context);
    await recomecar(page);
    const ficha = { ...await montarFicha(page, 'Guerreiro'), ...campos };
    const importou = await page.evaluate(async (json) => {
      const store = await import(new URL('./js/store.js', location.href).href);
      return store.importarPersonagensDetalhado(json).importados.length === 1;
    }, JSON.stringify([ficha]));
    expect(importou).toBe(true);
    await page.evaluate((h) => { location.hash = h; }, `#ficha/${ficha.id}`);
    await page.waitForSelector('#btn-print', { state: 'attached' });
    return page;
  }

  test('texto legítimo de item aparece igual no popup dele', async ({ context }) => {
    const texto = 'Corda < 15 m & "gancho"';
    const page = await abrirImportada(context, {
      inventario: [{ nome: 'Corda', tipo: 'equipamento', quantidade: 1, descricao: texto, dados: {} }],
    });
    expect(await clicar(page, '[data-info-inv-sheet="0"]')).toBe(true);
    await expect(page.locator('#modal-corpo')).toContainText(texto);
  });

  test('marcação e entidade digitadas no item aparecem como texto', async ({ context }) => {
    const texto = '<b>Corda</b> &amp; gancho';
    const page = await abrirImportada(context, {
      inventario: [{ nome: 'Corda', tipo: 'equipamento', quantidade: 1, descricao: texto, dados: {} }],
    });
    expect(await clicar(page, '[data-info-inv-sheet="0"]')).toBe(true);
    await expect(page.locator('#modal-corpo')).toContainText(texto);
  });

  test('condição com aspas no nome abre o popup dela', async ({ context }) => {
    const nome = 'Medo "leve"';
    const page = await abrirImportada(context, { condicoes: [nome] });
    expect(await clicar(page, '[data-condicao-info]')).toBe(true);
    await expect(page.locator('#modal-overlay')).toBeVisible();
    await expect(page.locator('#modal-overlay')).toContainText(nome);
  });

  /** Diz se o marcador executou em algum momento até agora. */
  async function semExecucao(page, momento) {
    expect.soft(await executou(page), momento).toBe(false);
  }

  /** Abre o level-up e avança passo a passo, marcando as opções de Especialização, até a confirmação. */
  async function percorrerLevelUp(page, { confirmar = false, talento = '' } = {}) {
    await abrirModalLevelUp(page);
    for (let i = 0; i < 12; i++) {
      await semExecucao(page, `passo ${i + 1} do level-up`);
      await page.evaluate(() => {
        for (const sel of ['[data-ladino-expertise]', '[data-bardo-expertise]', '[data-guardiao-expertise]',
          '[name="explorador_expertise"]']) {
          const caixa = document.querySelector(`#modal-overlay ${sel}`);
          if (caixa && !caixa.checked) caixa.click();
        }
      });
      if (talento && await page.locator('#levelup-talento-lista').count()) {
        await clicar(page, `#levelup-talento-lista [data-opcao="${talento}"] .opcao-check`);
        await page.waitForTimeout(500);
        return;
      }
      if (await page.locator('#btn-confirmar-levelup').count()) break;
      const proximo = page.locator('#btn-step-proximo');
      if (!await proximo.isEnabled().catch(() => false)) break;
      await proximo.click();
      await page.waitForTimeout(400);
    }
    if (confirmar) {
      await page.locator('#btn-confirmar-levelup').click();
      await expect(page.locator('#btn-confirmar-levelup')).toHaveCount(0);
    }
    await semExecucao(page, 'fim do level-up');
  }

  test('foto envenenada não executa em Editar ficha, aba Detalhes', async ({ context }) => {
    const page = await abrirImportada(context, { imagem: MARCADOR });
    await clicar(page, '#btn-editar-ficha');
    await page.locator('[data-edicao-secao="detalhes"]').click();
    await expect(page.locator('#edicao-imagem-preview')).toBeAttached();
    await semExecucao(page, 'aba Detalhes');
  });

  test('bônus de antecedente envenenado não executa em Editar ficha', async ({ context }) => {
    const page = await abrirImportada(context, { bonus_antecedente: { forca: MARCADOR } });
    await clicar(page, '#btn-editar-ficha');
    await expect(page.locator('[data-edicao-secao="atributos"]')).toBeAttached();
    await semExecucao(page, 'aba Atributos');
  });

  for (const [classe, nivel] of [['Ladino', 5], ['Bardo', 1], ['Guardião', 8], ['Guardião', 1]]) {
    test(`perícia envenenada não executa no level-up: ${classe} ${nivel}`, async ({ context }) => {
      const page = await abrirImportada(context, {
        classe, nivel, xp: 355000, pericias_proficientes: [MARCADOR, 'Atletismo', 'História'],
        inventario: [],
      });
      await semExecucao(page, 'ficha');
      // O Ladino confirma o nível: o resumo lista as perícias escolhidas.
      await percorrerLevelUp(page, { confirmar: classe === 'Ladino' });
    });
  }

  for (const [nivel, talento] of [[3, 'Especialista em Perícia'], [18, 'Dádiva da Proficiência em Perícia']]) {
    test(`perícia envenenada não executa na escolha do talento ${talento}`, async ({ context }) => {
      const page = await abrirImportada(context, {
        nivel, xp: 355000, pericias_proficientes: [MARCADOR, 'Atletismo'], inventario: [],
      });
      await percorrerLevelUp(page, { talento });
      await expect(page.locator('select.escolha-talento-levelup').first()).toBeAttached();
      await semExecucao(page, 'selects do talento');
    });
  }

  const sinks = [
    ['animal da Fúria', { classe: 'Bárbaro', subclasse: 'Trilha do Coração Selvagem', nivel: 6,
      recursos: { furia_ativa: true, furia_animal: MARCADOR } }],
    ['constelação ativa', { classe: 'Druida', subclasse: 'Círculo das Estrelas', nivel: 3,
      recursos: { druida: { subclasses: { estrelas: { constelacao_ativa: MARCADOR } } } } }],
    ['usos da Sobrecarga', { classe: 'Mago', subclasse: 'Evocador', nivel: 14,
      recursos: { mago: { subclasses: { evocador: { sobrecarga_usos: MARCADOR } } } } }],
    ['moedas', { moedas: { po: MARCADOR, pp: MARCADOR } }],
  ];
  for (const [nome, campos] of sinks) {
    test(`valor envenenado não executa na ficha: ${nome}`, async ({ context }) => {
      const page = await abrirImportada(context, campos);
      await semExecucao(page, 'ficha');
      await clicar(page, '#btn-edit-po');
      await semExecucao(page, 'carteira');
    });
  }

  test('magia com aspas no nome é conjurada pelo botão', async ({ context }) => {
    const nome = 'Bola "Azul"';
    const erros = [];
    context.on('page', (p) => p.on('pageerror', (e) => erros.push(e.message)));
    const page = await abrirImportada(context, {
      ...conjuradorPreparado('Mago'), magias_preparadas: [{ nome, circulo: 1 }],
      magias_conhecidas: [], grimorio: [{ nome, circulo: 1 }],
    });
    page.on('pageerror', (e) => erros.push(e.message));
    expect(await clicar(page, '[data-conjurar]')).toBe(true);
    await expect.poll(() => page.evaluate(() => {
      const ficha = JSON.parse(localStorage.getItem('dnd_personagens'))[0];
      return ficha.espacos_magia?.conjuracao?.['1'] === 1;
    })).toBe(true);
    expect(erros).toEqual([]);
  });

  for (const [indice, campo] of [[0, 'classe'], [0, 'subclasse'], [1, 'classe'], [1, 'subclasse']]) {
    test(`multiclasse com classes[${indice}].${campo} envenenado não executa`, async ({ context }) => {
      test.setTimeout(120_000);
      const page = await prepararPagina(context);
      await recomecar(page);
      // Truque sem classe: faz o card "Trocar Truques" citar a classe que sobe.
      const ficha = {
        ...await montarFicha(page, 'Guerreiro'), xp: 355000,
        magias_conhecidas: [{ nome: 'Luz', circulo: 0 }],
        classes: [{ classe: 'Guerreiro', subclasse: '', nivel: 3 }, { classe: 'Mago', subclasse: '', nivel: 2 }],
      };
      ficha.classes[indice][campo] = MARCADOR;
      const importou = await page.evaluate(async (json) => {
        const store = await import(new URL('./js/store.js', location.href).href);
        return store.importarPersonagensDetalhado(json).importados.length === 1;
      }, JSON.stringify([ficha]));
      expect(importou).toBe(true);
      const r = await percorrerTelas(page, ficha, 'Guerreiro');
      expect.soft(r.ausentes, 'telas não desenhadas').toEqual([]);
      expect(r.executou, 'telas que executaram código').toEqual([]);

      // Sobe cada uma das duas classes e percorre o assistente dela.
      let citouTrocaDeTruques = false;
      for (let classe = 0; classe < 2; classe++) {
        await page.reload();
        await page.waitForSelector('#btn-levelup', { state: 'attached' });
        const abriu = await abrirModalLevelUp(page, { pularEscolhaDeClasse: false });
        // Classe inexistente não carrega no app: o assistente pode não abrir nem avançar.
        expect(abriu || campo === 'classe', 'assistente de level-up aberto').toBe(true);
        if (!abriu) break;
        // Clique pelo DOM: o card da classe fica fora da área visível do modal.
        await page.evaluate((i) => document.querySelectorAll('[name="classe-que-sobe"]')[i]?.click(), classe);
        await page.waitForTimeout(400);
        for (let passo = 0; passo < 8; passo++) {
          await semExecucao(page, `classe ${classe + 1}, passo ${passo + 1} do level-up`);
          citouTrocaDeTruques ||= (await page.locator('#levelup-trocas-truque-feitas').count()) > 0;
          const proximo = page.locator('#btn-step-proximo');
          if (!await proximo.isEnabled({ timeout: 1_000 }).catch(() => false)) break;
          await proximo.click();
          await page.waitForTimeout(400);
        }
      }
      if (campo === 'subclasse') expect(citouTrocaDeTruques, 'card de troca de truques desenhado').toBe(true);
    });
  }

  test('ficha já salva no aparelho não executa código', async ({ context }) => {
    const page = await prepararPagina(context);
    await recomecar(page);
    let ficha = await montarFicha(page, 'Guerreiro');
    for (const caminho of ['pv_max', 'condicoes', 'atributos.forca']) ficha = envenenar(ficha, caminho);
    await page.evaluate((f) => localStorage.setItem('dnd_personagens', JSON.stringify([f])), ficha);
    const r = await percorrerTelas(page, ficha, 'Guerreiro');
    expect.soft(r.ausentes, 'telas não desenhadas').toEqual([]);
    expect(r.executou, 'telas que executaram código').toEqual([]);
  });
});
