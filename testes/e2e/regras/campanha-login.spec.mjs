// Login no emulador do Firebase: flag ligada, flag desligada e sem rede.
import { test, expect } from '@playwright/test';
import { SITE, abrirComo, chamarAuth, prepararContexto } from './campanha-helpers.mjs';

test('com a flag, o login de teste mostra o usuário na home', async ({ browser }) => {
  const page = await abrirComo(browser, 'mestre@teste.dev');
  await expect(page.getByText('mestre@teste.dev')).toBeVisible();

  // Sessão salva: o iniciarAuth() só resolve depois de restaurar o usuário.
  await page.reload();
  const email = await page.evaluate(async () => {
    const auth = await import(new URL('./js/auth.js', location.href).href);
    await auth.iniciarAuth();
    return auth.getUsuario()?.email ?? null;
  });
  expect(email).toBe('mestre@teste.dev');

  // Firestore do emulador: a regra libera os próprios documentos.
  const gravado = await page.evaluate(async () => {
    const auth = await import(new URL('./js/auth.js', location.href).href);
    const { doc, setDoc, getDoc } = await auth.getFirestoreModules();
    const ref = doc(auth.getDb(), `users/${auth.getUsuario().uid}/preferencias`, 'teste');
    await setDoc(ref, { ok: true });
    return (await getDoc(ref)).data();
  });
  expect(gravado).toEqual({ ok: true });
  await page.context().close();
});

test('sem a flag, o login de teste é recusado', async ({ context, page }) => {
  await prepararContexto(context, { emulador: false });
  await page.goto(SITE);
  await expect(page.locator('#btn-login-google')).toBeVisible();
  await expect(chamarAuth(page, 'entrarNoEmulador', 'mestre@teste.dev')).rejects.toThrow(/emulador/);
});

test('sem rede, a home abre e o iniciarAuth() não trava', async ({ browser }) => {
  const page = await abrirComo(browser, 'offline@teste.dev');

  /** Recarrega e devolve o e-mail da sessão após o iniciarAuth(); 'travou' em 10 s. */
  const recarregar = async () => {
    await page.reload();
    await expect(page.locator('#btn-area-personagens')).toBeVisible();
    return page.evaluate(async () => {
      const auth = await import(new URL('./js/auth.js', location.href).href);
      const travou = new Promise((r) => setTimeout(() => r('travou'), 10_000));
      return Promise.race([auth.iniciarAuth().then(() => auth.getUsuario()?.email ?? null), travou]);
    });
  };

  // Servidores do Firebase inacessíveis: a sessão salva continua valendo.
  await page.context().route(/^http:\/\/127\.0\.0\.1:(9099|8080)\//, (rota) => rota.abort('internetdisconnected'));
  expect(await recarregar()).toBe('offline@teste.dev');

  // SDK inacessível: a home abre sem conta.
  await page.context().route('https://www.gstatic.com/**', (rota) => rota.abort('internetdisconnected'));
  expect(await recarregar()).toBeNull();
  await expect(page.locator('#btn-login-google')).toBeVisible();
  await page.context().close();
});
