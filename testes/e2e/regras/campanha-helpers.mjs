// Apoio aos specs de campanha: contexto de navegador ligado ao emulador do Firebase.
import { expect } from '@playwright/test';

export const SITE = 'http://127.0.0.1:8803/site/';

const EMULADORES = 'http://127.0.0.1:9099 http://127.0.0.1:8080';
const PRODUCAO = /^https:\/\/[^/]*(googleapis\.com|firebaseapp\.com|firebaseio\.com)\//;

/**
 * Prepara o contexto: bloqueia o Firebase de produção e libera os emuladores na CSP servida
 * ao teste (o index.html publicado não muda). Com `emulador: false` a flag não é ligada.
 */
export async function prepararContexto(context, { emulador = true } = {}) {
  // O HTML entregue pelo route perde a origem local; sem a permissão o Chrome bloqueia o loopback.
  await context.grantPermissions(['local-network-access']);
  await context.route(PRODUCAO, (rota) => rota.abort());
  await context.route((url) => url.origin === new URL(SITE).origin && url.pathname === '/site/', async (rota) => {
    const resposta = await rota.fetch();
    const html = (await resposta.text()).replace("connect-src 'self'", `connect-src 'self' ${EMULADORES}`);
    await rota.fulfill({ response: resposta, body: html });
  });
  if (emulador) {
    await context.addInitScript(() => localStorage.setItem('usar_emulador_firebase', '1'));
  }
}

/** Chama uma função exportada pelo auth.js dentro da página. */
export function chamarAuth(page, funcao, ...args) {
  return page.evaluate(async ([nome, parametros]) => {
    const auth = await import(new URL('./js/auth.js', location.href).href);
    const retorno = await auth[nome](...parametros);
    return retorno?.email ?? null;
  }, [funcao, args]);
}

/** Abre a home num contexto novo, já logado no emulador com o e-mail dado. */
export async function abrirComo(browser, email) {
  const context = await browser.newContext();
  await prepararContexto(context);
  const page = await context.newPage();
  await page.goto(SITE);
  await chamarAuth(page, 'entrarNoEmulador', email);
  await expect(page.locator('#btn-logout')).toBeVisible();
  return page;
}

/** Abre o site num contexto novo, ligado ao emulador e sem login. */
export async function abrirSemConta(browser, hash = '') {
  const context = await browser.newContext();
  await prepararContexto(context);
  const page = await context.newPage();
  await page.goto(SITE + hash);
  return page;
}
