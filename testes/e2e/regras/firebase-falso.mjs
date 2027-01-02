// Firebase em memória: responde aos três módulos do CDN que o auth.js importa.

const BASE = 'https://www.gstatic.com/firebasejs/11.4.0/';

const APP = 'export const initializeApp = () => ({});';

const AUTH = `
const estado = () => window.__fb;
const ouvintes = [];
const avisar = () => ouvintes.forEach((cb) => cb(estado().usuario));
export const getAuth = () => ({});
export const onAuthStateChanged = (_auth, cb) => {
  ouvintes.push(cb);
  setTimeout(() => cb(estado().usuario), estado().atrasoLoginMs);
};
export class GoogleAuthProvider {}
export const signInWithPopup = async () => {
  estado().usuario = estado().conta;
  sessionStorage.removeItem('__fbSaiu');
  avisar();
  return { user: estado().usuario };
};
export const signOut = async () => {
  await estado().esperarSaida;
  if (estado().recusarSaida) throw new Error('falha ao sair');
  estado().usuario = null;
  sessionStorage.setItem('__fbSaiu', '1');
  avisar();
};
`;

const FIRESTORE = `
const docs = () => window.__fb.documentos;
const copia = (v) => JSON.parse(JSON.stringify(v));
const conferir = (caminho) => {
  if (window.__fb.recusar.some((trecho) => caminho.includes(trecho))) throw new Error('permission-denied');
};
const ler = (ref) => {
  conferir(ref.path);
  const dados = docs()[ref.path];
  return { exists: () => dados !== undefined, data: () => copia(dados) };
};
const gravar = (ref, dados) => { conferir(ref.path); docs()[ref.path] = copia(dados); };
export const getFirestore = () => ({});
export const doc = (_db, ...partes) => ({ path: partes.join('/') });
export const collection = (_db, caminho) => ({ path: caminho });
export const getDoc = async (ref) => {
  const lento = Object.entries(window.__fb.atrasos || {}).find(([trecho]) => ref.path.includes(trecho));
  if (lento) await new Promise((r) => setTimeout(r, lento[1]));
  return ler(ref);
};
export const setDoc = async (ref, dados) => gravar(ref, dados);
// Só com __fb.lerDoServidor: os demais specs contam com a leitura das mesas indisponível.
export const getDocFromServer = window.__fb.lerDoServidor ? getDoc : undefined;
export const getDocs = async (ref) => {
  conferir(ref.path);
  window.__fb.listagens = (window.__fb.listagens || 0) + 1;
  const prefixo = ref.path + '/';
  return {
    docs: Object.keys(docs())
      .filter((c) => c.startsWith(prefixo) && !c.slice(prefixo.length).includes('/'))
      .map((c) => ({ id: c.slice(prefixo.length), data: () => copia(docs()[c]) })),
  };
};
export const runTransaction = async (_db, fn) => fn({ get: async (ref) => ler(ref), set: gravar });
`;

/**
 * Instala a nuvem falsa no contexto. Os documentos ficam em `window.__fb.documentos`
 * (chave = caminho) e `recusar` lista trechos de caminho que a nuvem nega.
 * Na página, `__fb.recusarSaida` faz o logout falhar e `__fb.esperarSaida` (Promise) o atrasa.
 */
export async function instalarFirebaseFalso(context, { atrasoLoginMs = 0, documentos = {}, recusar = [], logado = true } = {}) {
  await context.addInitScript((cfg) => {
    const conta = { uid: 'u-teste', displayName: 'Conta de Teste', email: 'teste@exemplo.com', photoURL: '' };
    const saiu = sessionStorage.getItem('__fbSaiu') === '1';
    window.__fb = { ...cfg, conta, usuario: cfg.logado && !saiu ? conta : null };
  }, { atrasoLoginMs, documentos, recusar, logado });

  const modulos = { 'firebase-app.js': APP, 'firebase-auth.js': AUTH, 'firebase-firestore.js': FIRESTORE };
  for (const [arquivo, corpo] of Object.entries(modulos)) {
    await context.route(BASE + arquivo, (rota) => rota.fulfill({
      status: 200,
      contentType: 'text/javascript',
      headers: { 'access-control-allow-origin': '*' },
      body: corpo,
    }));
  }
}
