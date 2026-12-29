// Regras do Firestore (firestore.rules) no emulador: caso permitido e negado de cada permissão.
// Rodar em testes/e2e: npx firebase emulators:exec --config ../../firebase.json --project demo-dnd --only firestore "node --test ../regras/emulador/firestore-rules.test.mjs"
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

// As dependências ficam em testes/e2e/node_modules, fora do caminho de resolução deste arquivo.
const require = createRequire(new URL('../../e2e/package.json', import.meta.url));
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const {
  doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, writeBatch, query, where, setLogLevel,
} = require('firebase/firestore');

let ambiente;

// Firestore autenticado como `uid`; sem `uid`, anônimo.
const como = (uid) => (uid ? ambiente.authenticatedContext(uid) : ambiente.unauthenticatedContext()).firestore();

// Grava documentos ignorando as regras; cada item é [caminho, dados].
const semear = (itens) => ambiente.withSecurityRulesDisabled(async (ctx) => {
  for (const [caminho, dados] of itens) await setDoc(doc(ctx.firestore(), caminho), dados);
});

// Leitura, gravação e exclusão de um documento por um usuário.
const ler = (uid, caminho) => getDoc(doc(como(uid), caminho));
const listar = (uid, caminho) => getDocs(collection(como(uid), caminho));
const gravar = (uid, caminho, dados) => setDoc(doc(como(uid), caminho), dados);
const alterar = (uid, caminho, dados) => updateDoc(doc(como(uid), caminho), dados);
const apagar = (uid, caminho) => deleteDoc(doc(como(uid), caminho));

// Aplica as operações [tipo, caminho, dados] num lote atômico do usuário.
const lote = (uid, operacoes) => {
  const db = como(uid);
  const b = writeBatch(db);
  for (const [tipo, caminho, dados] of operacoes) {
    if (tipo === 'delete') b.delete(doc(db, caminho));
    else b[tipo](doc(db, caminho), dados);
  }
  return b.commit();
};

// Documentos do modelo de dados.
const mesa = (mestre, codigo, extra = {}) => ({
  nome: 'Mesa', mestre_uid: mestre, mestre_nome: mestre, codigo, criada_em: '2026-12-28', excluindo: false, ...extra,
});
const membro = (uid, codigo, papel = 'jogador') => ({ uid, nome: uid, papel, codigo, entrou_em: '2026-12-28' });
const vinculo = (dono, ativo = true, mestre = 'mestre') => ({
  dono_uid: dono, mestre_uid: mestre, nome: 'Ficha', ativo, desde: '2026-12-28',
});
const perfil = (dono) => ({ nome: 'Ficha', classe: 'Mago 1', imagem: '', dono_uid: dono });
const entrada = (autor, papel = 'jogador') => ({
  autor_uid: autor, autor_nome: autor, papel, em: '2026-12-28', mudancas: [{ campo: 'PV', antes: '32', depois: '22' }],
});
const semConvite = (codigo) => ambiente.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), `convites/${codigo}`)));
const ficha = (cid) => ({ id: 'p1', nome: 'Ficha', ...(cid === undefined ? {} : { campanha_id: cid }) });

const FICHA = 'users/ana/personagens/p1';
const VINCULO = 'campanhas/c1/vinculos/p1';
const HISTORICO = `${VINCULO}/historico`;

// Consulta de vínculos como o mestre precisa fazer: filtrada pelo próprio `mestre_uid`.
const vinculosDoMestre = (uid) => getDocs(query(collection(como(uid), 'campanhas/c1/vinculos'), where('mestre_uid', '==', uid)));

before(async () => {
  setLogLevel('silent');
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-dnd',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  });
});

after(async () => { await ambiente?.cleanup(); });

// Cenário: mesa c1 (mestre; jogadores ana e bia; ficha p1 da ana) e mesa c2 (mestre rui).
beforeEach(async () => {
  await ambiente.clearFirestore();
  await semear([
    [FICHA, ficha('c1')],
    ['users/ana/personagens/p2', { id: 'p2', nome: 'Fora da mesa' }],
    ['campanhas/c1', mesa('mestre', 'ABC234')],
    ['campanhas/c2', mesa('rui', 'XYZ789')],
    ['convites/ABC234', { campanha_id: 'c1', mestre_uid: 'mestre' }],
    ['convites/XYZ789', { campanha_id: 'c2', mestre_uid: 'rui' }],
    ['campanhas/c1/membros/mestre', membro('mestre', 'ABC234', 'mestre')],
    ['campanhas/c1/membros/ana', membro('ana', 'ABC234')],
    ['campanhas/c1/membros/bia', membro('bia', 'ABC234')],
    ['campanhas/c2/membros/rui', membro('rui', 'XYZ789', 'mestre')],
    ['campanhas/c1/perfis/p1', perfil('ana')],
    [VINCULO, vinculo('ana')],
    [`${HISTORICO}/h1`, entrada('ana')],
  ]);
});

// ---------- users/{uid} ----------

test('dono tem acesso total a users/{uid}; outro usuário e anônimo não', async () => {
  for (const caminho of [FICHA, 'users/ana/preferencias/pastas', 'users/ana/campanhas/c1', 'users/ana/x/y/z/w']) {
    await assertSucceeds(gravar('ana', caminho, { nome: 'n' }));
    await assertSucceeds(ler('ana', caminho));
    await assertFails(gravar('bia', caminho, { nome: 'n' }));
    await assertFails(ler(null, caminho));
  }
  await assertFails(ler('bia', 'users/ana/preferencias/pastas'));
  await assertFails(ler('mestre', 'users/ana/campanhas/c1'));
  await assertSucceeds(listar('ana', 'users/ana/personagens'));
  // Lápide gravada pela sincronização.
  await assertSucceeds(gravar('ana', FICHA, { id: 'p1', removido: true }));
  await assertSucceeds(apagar('ana', FICHA));
});

test('mestre lê a ficha que está na mesa; a fora da mesa não', async () => {
  await assertSucceeds(ler('mestre', FICHA));
  await assertFails(ler('mestre', 'users/ana/personagens/p2'));
  await assertFails(ler('mestre', 'users/ana/personagens/inexistente'));
  await assertFails(ler(null, FICHA));
});

test('mestre não lê depois de o vínculo ficar inativo', async () => {
  await assertSucceeds(ler('mestre', FICHA));
  await semear([[VINCULO, vinculo('ana', false)]]);
  await assertFails(ler('mestre', FICHA));
});

test('mestre não lê durante nem depois da exclusão da mesa', async () => {
  await assertSucceeds(ler('mestre', FICHA));
  await semear([['campanhas/c1', mesa('mestre', 'ABC234', { excluindo: true })]]);
  await assertFails(ler('mestre', FICHA));
  await ambiente.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'campanhas/c1')));
  await assertFails(ler('mestre', FICHA));
});

test('campanha_id da ficha não é confiado: valor inválido ou de outra mesa nega', async () => {
  await assertSucceeds(ler('mestre', FICHA));
  for (const cid of [undefined, null, 7, ['c1'], { id: 'c1' }, '', 'c1/membros/ana', 'nao-existe', 'c2']) {
    await semear([[FICHA, ficha(cid)]]);
    await assertFails(ler('mestre', FICHA));
    await assertFails(ler('rui', FICHA));
  }
});

test('vínculo com dono_uid diferente do dono da ficha não libera a leitura', async () => {
  await assertSucceeds(ler('mestre', FICHA));
  await semear([[VINCULO, vinculo('bia')]]);
  await assertFails(ler('mestre', FICHA));
});

test('mestre não lista nem grava as fichas do jogador', async () => {
  await assertSucceeds(ler('mestre', FICHA));
  await assertFails(listar('mestre', 'users/ana/personagens'));
  await assertFails(getDocs(query(collection(como('mestre'), 'users/ana/personagens'), where('campanha_id', '==', 'c1'))));
  await assertFails(alterar('mestre', FICHA, { nome: 'x' }));
  await assertFails(gravar('mestre', FICHA, ficha('c1')));
  await assertFails(apagar('mestre', FICHA));
});

test('outro jogador da mesa e mestre de outra mesa não leem a ficha', async () => {
  await assertSucceeds(ler('mestre', FICHA));
  await assertFails(ler('bia', FICHA));
  await assertFails(ler('rui', FICHA));
});

// ---------- campanhas ----------

test('campanha: membros leem; quem não é membro não; ninguém lista', async () => {
  await assertSucceeds(ler('ana', 'campanhas/c1'));
  await assertSucceeds(ler('mestre', 'campanhas/c1'));
  await assertFails(ler('rui', 'campanhas/c1'));
  await assertFails(ler(null, 'campanhas/c1'));
  await assertFails(listar('mestre', 'campanhas'));
  await assertFails(getDocs(query(collection(como('mestre'), 'campanhas'), where('mestre_uid', '==', 'mestre'))));
});

test('campanha: cria quem se declara mestre_uid', async () => {
  await assertSucceeds(gravar('zed', 'campanhas/c3', mesa('zed', 'DEF345')));
  await assertFails(gravar('zed', 'campanhas/c4', mesa('mestre', 'DEF345')));
  await assertFails(gravar(null, 'campanhas/c4', mesa('zed', 'DEF345')));
  await assertFails(gravar('zed', 'campanhas/c4', mesa('zed', 'DEF345', { excluindo: true })));
  await assertFails(gravar('zed', 'campanhas/c4', mesa('zed', 'DEF345', { extra: 1 })));
});

test('campanha: só o mestre altera; mestre_uid não muda e excluindo não volta a falso', async () => {
  await assertSucceeds(alterar('mestre', 'campanhas/c1', { nome: 'Nova' }));
  await assertFails(alterar('ana', 'campanhas/c1', { nome: 'Nova' }));
  await assertFails(alterar('rui', 'campanhas/c1', { excluindo: true }));
  await assertFails(alterar('mestre', 'campanhas/c1', { mestre_uid: 'ana' }));
  await assertFails(alterar('mestre', 'campanhas/c1', { excluindo: 'sim' }));
  await assertSucceeds(alterar('mestre', 'campanhas/c1', { excluindo: true }));
  await assertFails(alterar('mestre', 'campanhas/c1', { excluindo: false }));
  await assertFails(gravar('mestre', 'campanhas/c1', { ...mesa('mestre', 'ABC234'), excluindo: false }));
});

test('campanha: só o mestre apaga, e só depois de excluindo', async () => {
  await assertFails(apagar('mestre', 'campanhas/c1'));
  await assertSucceeds(alterar('mestre', 'campanhas/c1', { excluindo: true }));
  await assertFails(apagar('ana', 'campanhas/c1'));
  await assertFails(apagar('rui', 'campanhas/c1'));
  await assertSucceeds(apagar('mestre', 'campanhas/c1'));
});

test('criação da mesa num lote só: campanha, convite, inscrição e índice', async () => {
  const operacoes = (uid, codigo) => [
    ['set', 'campanhas/c3', mesa(uid, codigo)],
    ['set', `convites/${codigo}`, { campanha_id: 'c3', mestre_uid: uid }],
    ['set', `campanhas/c3/membros/${uid}`, membro(uid, codigo, 'mestre')],
    ['set', `users/${uid}/campanhas/c3`, { nome: 'Mesa', papel: 'mestre' }],
  ];
  // Código já usado: o convite vira update e o lote inteiro cai.
  await assertFails(lote('zed', operacoes('zed', 'ABC234')));
  await assertSucceeds(lote('zed', operacoes('zed', 'DEF345')));
});

// ---------- convites ----------

test('convite: get logado; anônimo e list negados', async () => {
  await assertSucceeds(ler('zed', 'convites/ABC234'));
  await assertFails(ler(null, 'convites/ABC234'));
  await assertFails(listar('mestre', 'convites'));
  await assertFails(getDocs(query(collection(como('mestre'), 'convites'), where('mestre_uid', '==', 'mestre'))));
});

test('convite: cria só o mestre da campanha apontada, com o código dela', async () => {
  await semConvite('ABC234');
  const convite = (extra = {}) => ({ campanha_id: 'c1', mestre_uid: 'mestre', ...extra });
  await assertFails(gravar('rui', 'convites/ABC234', convite({ mestre_uid: 'rui' })));
  await assertFails(gravar('ana', 'convites/ABC234', convite({ mestre_uid: 'ana' })));
  await assertFails(gravar('mestre', 'convites/ABC234', convite({ mestre_uid: 'rui' })));
  await assertFails(gravar('mestre', 'convites/ABC234', convite({ campanha_id: 'nao-existe' })));
  await assertFails(gravar('mestre', 'convites/ABC234', convite({ campanha_id: 'c1/membros/ana' })));
  await assertFails(gravar('mestre', 'convites/ABC234', convite({ extra: 1 })));
  // Código diferente do gravado na mesa.
  await assertFails(gravar('mestre', 'convites/GHJ456', convite()));
  await assertSucceeds(gravar('mestre', 'convites/ABC234', convite()));
});

test('convite: sem update, nem pelo próprio mestre nem por outro', async () => {
  await semConvite('XYZ789');
  await assertSucceeds(gravar('rui', 'convites/XYZ789', { campanha_id: 'c2', mestre_uid: 'rui' }));
  await assertFails(gravar('rui', 'convites/ABC234', { campanha_id: 'c2', mestre_uid: 'rui' }));
  await assertFails(gravar('mestre', 'convites/ABC234', { campanha_id: 'c1', mestre_uid: 'mestre' }));
});

test('convite: apaga só o mestre dele', async () => {
  await assertFails(apagar('rui', 'convites/ABC234'));
  await assertFails(apagar('ana', 'convites/ABC234'));
  await assertSucceeds(apagar('mestre', 'convites/ABC234'));
});

// ---------- membros ----------

test('membros: membros leem e listam; quem não é membro não', async () => {
  await assertSucceeds(listar('bia', 'campanhas/c1/membros'));
  await assertSucceeds(ler('mestre', 'campanhas/c1/membros/ana'));
  await assertFails(listar('rui', 'campanhas/c1/membros'));
  await assertFails(ler('zed', 'campanhas/c1/membros/ana'));
});

test('entrada: só a própria, com o código da mesa', async () => {
  const destino = 'campanhas/c1/membros/zed';
  const { codigo, ...semCodigo } = membro('zed', 'ABC234');
  await assertFails(gravar('zed', destino, semCodigo));
  await assertFails(gravar('zed', destino, membro('zed', 'XYZ789')));
  await assertFails(gravar('zed', destino, membro('zed', 'ABC234', 'mestre')));
  await assertFails(gravar('zed', destino, membro('zed', 'ABC234', 'outro')));
  await assertFails(gravar('zed', destino, membro('ana', 'ABC234')));
  await assertFails(gravar('rui', destino, membro('zed', 'ABC234')));
  await assertFails(gravar('zed', destino, { ...membro('zed', 'ABC234'), extra: 1 }));
  await assertFails(gravar('zed', 'campanhas/nao-existe/membros/zed', membro('zed', 'ABC234')));
  await assertSucceeds(gravar('zed', destino, membro('zed', 'ABC234')));
});

test('inscrição não tem update', async () => {
  await assertSucceeds(gravar('zed', 'campanhas/c1/membros/zed', membro('zed', 'ABC234')));
  await assertFails(alterar('zed', 'campanhas/c1/membros/zed', { nome: 'x' }));
  await assertFails(alterar('mestre', 'campanhas/c1/membros/ana', { papel: 'mestre' }));
});

test('inscrição: apaga o próprio ou o mestre', async () => {
  await assertFails(apagar('ana', 'campanhas/c1/membros/bia'));
  await assertFails(apagar('rui', 'campanhas/c1/membros/bia'));
  await assertSucceeds(apagar('ana', 'campanhas/c1/membros/ana'));
  await assertSucceeds(apagar('mestre', 'campanhas/c1/membros/bia'));
});

// ---------- perfis ----------

test('perfis: membros leem; quem não é membro não', async () => {
  await assertSucceeds(listar('bia', 'campanhas/c1/perfis'));
  await assertSucceeds(ler('mestre', 'campanhas/c1/perfis/p1'));
  await assertFails(listar('rui', 'campanhas/c1/perfis'));
  await assertFails(ler('zed', 'campanhas/c1/perfis/p1'));
});

test('perfil: grava o dono do vínculo ativo, só os campos do modelo', async () => {
  const destino = 'campanhas/c1/perfis/p1';
  await assertSucceeds(gravar('ana', destino, { ...perfil('ana'), nome: 'Novo' }));
  await assertFails(gravar('bia', destino, perfil('bia')));
  await assertFails(gravar('mestre', destino, perfil('ana')));
  await assertFails(gravar('ana', destino, perfil('bia')));
  await assertFails(gravar('ana', destino, { ...perfil('ana'), anotacoes: 'x' }));
  await assertFails(gravar('ana', 'campanhas/c1/perfis/sem-vinculo', perfil('ana')));
  await semear([[VINCULO, vinculo('ana', false)]]);
  await assertFails(gravar('ana', destino, perfil('ana')));
});

test('perfil: apaga o dono ou o mestre', async () => {
  const destino = 'campanhas/c1/perfis/p1';
  await assertFails(apagar('bia', destino));
  await assertFails(apagar('rui', destino));
  await assertSucceeds(apagar('ana', destino));
  await semear([[destino, perfil('ana')]]);
  await assertSucceeds(apagar('mestre', destino));
});

// ---------- vinculos ----------

test('vínculo: lê o dono e o mestre; outro jogador não', async () => {
  await assertSucceeds(ler('ana', VINCULO));
  await assertSucceeds(ler('mestre', VINCULO));
  await assertSucceeds(vinculosDoMestre('mestre'));
  await assertFails(listar('mestre', 'campanhas/c1/vinculos'));
  await assertSucceeds(getDocs(query(collection(como('ana'), 'campanhas/c1/vinculos'), where('dono_uid', '==', 'ana'))));
  await assertFails(ler('bia', VINCULO));
  await assertFails(ler('rui', VINCULO));
  await assertFails(listar('ana', 'campanhas/c1/vinculos'));
  // Vínculo inexistente é legível por membro, o que o distingue do vínculo de outro dono.
  await assertSucceeds(ler('bia', 'campanhas/c1/vinculos/novo'));
  await assertFails(ler('zed', 'campanhas/c1/vinculos/novo'));
});

test('vínculo: cria o dono que é membro da mesa', async () => {
  await assertSucceeds(gravar('bia', 'campanhas/c1/vinculos/p9', vinculo('bia')));
  await assertFails(gravar('zed', 'campanhas/c1/vinculos/p8', vinculo('zed')));
  await assertFails(gravar('mestre', 'campanhas/c1/vinculos/p8', vinculo('bia')));
  await assertFails(gravar('bia', 'campanhas/c1/vinculos/p8', vinculo('ana')));
  await assertFails(gravar('bia', 'campanhas/c1/vinculos/p8', { ...vinculo('bia'), extra: 1 }));
  await assertFails(gravar('bia', VINCULO, vinculo('bia')));
});

test('vínculo: desativa o dono ou o mestre; dono_uid não muda', async () => {
  await assertFails(alterar('bia', VINCULO, { ativo: false }));
  await assertFails(alterar('rui', VINCULO, { ativo: false }));
  await assertFails(alterar('ana', VINCULO, { dono_uid: 'bia' }));
  await assertFails(alterar('mestre', VINCULO, { dono_uid: 'mestre' }));
  await assertFails(alterar('mestre', VINCULO, { ativo: false, nome: 'x' }));
  await assertSucceeds(alterar('mestre', VINCULO, { ativo: false }));
  await semear([[VINCULO, vinculo('ana')]]);
  await assertSucceeds(alterar('ana', VINCULO, { ativo: false }));
});

test('vínculo: reativa só o dono membro, nunca o mestre', async () => {
  await semear([[VINCULO, vinculo('ana', false)]]);
  await assertFails(alterar('mestre', VINCULO, { ativo: true }));
  await assertSucceeds(alterar('ana', VINCULO, { ativo: true }));
  await semear([[VINCULO, vinculo('ana', false)]]);
  await assertSucceeds(apagar('ana', 'campanhas/c1/membros/ana'));
  await assertFails(alterar('ana', VINCULO, { ativo: true }));
});

test('vínculo não é apagado com a mesa ativa', async () => {
  await assertFails(apagar('mestre', VINCULO));
  await assertFails(apagar('ana', VINCULO));
  await semear([['campanhas/c1', mesa('mestre', 'ABC234', { excluindo: true })]]);
  await assertFails(apagar('ana', VINCULO));
  await assertFails(apagar('rui', VINCULO));
  await assertSucceeds(apagar('mestre', VINCULO));
});

// ---------- histórico ----------

test('histórico: lê o dono, mesmo fora da mesa, e o mestre', async () => {
  await assertSucceeds(listar('ana', HISTORICO));
  await assertSucceeds(listar('mestre', HISTORICO));
  await assertFails(listar('bia', HISTORICO));
  await assertFails(ler('rui', `${HISTORICO}/h1`));
  await semear([[VINCULO, vinculo('ana', false)]]);
  await assertSucceeds(apagar('ana', 'campanhas/c1/membros/ana'));
  await assertSucceeds(listar('ana', HISTORICO));
});

test('histórico: cria o dono ou o mestre, com autor_uid e papel próprios', async () => {
  await assertSucceeds(gravar('ana', `${HISTORICO}/h2`, entrada('ana')));
  await assertSucceeds(gravar('mestre', `${HISTORICO}/h3`, entrada('mestre', 'mestre')));
  await assertFails(gravar('bia', `${HISTORICO}/h4`, entrada('bia')));
  await assertFails(gravar('rui', `${HISTORICO}/h4`, entrada('rui', 'mestre')));
  await assertFails(gravar('ana', `${HISTORICO}/h4`, entrada('mestre', 'mestre')));
  await assertFails(gravar('ana', `${HISTORICO}/h4`, entrada('ana', 'mestre')));
  await assertFails(gravar('mestre', `${HISTORICO}/h4`, entrada('ana')));
  await assertFails(gravar('ana', `${HISTORICO}/h4`, { ...entrada('ana'), extra: 1 }));
  await assertFails(gravar('bia', 'campanhas/c1/vinculos/nao-existe/historico/h1', entrada('bia')));
});

test('saída pelo mestre: desativa o vínculo e grava o histórico no mesmo lote', async () => {
  await assertSucceeds(lote('mestre', [
    ['update', VINCULO, { ativo: false }],
    ['set', `${HISTORICO}/saida`, entrada('mestre', 'mestre')],
    ['delete', 'campanhas/c1/perfis/p1'],
  ]));
  await assertFails(ler('mestre', FICHA));
});

test('histórico não é editado nem apagado com a mesa ativa', async () => {
  for (const uid of ['ana', 'mestre']) {
    await assertFails(alterar(uid, `${HISTORICO}/h1`, { mudancas: [] }));
    await assertFails(gravar(uid, `${HISTORICO}/h1`, entrada(uid, uid === 'ana' ? 'jogador' : 'mestre')));
    await assertFails(apagar(uid, `${HISTORICO}/h1`));
  }
  await semear([['campanhas/c1', mesa('mestre', 'ABC234', { excluindo: true })]]);
  await assertFails(apagar('ana', `${HISTORICO}/h1`));
  await assertFails(alterar('mestre', `${HISTORICO}/h1`, { mudancas: [] }));
  await assertSucceeds(apagar('mestre', `${HISTORICO}/h1`));
});

// ---------- exclusão da mesa ----------

test('com excluindo, ninguém entra nem cria nada; desativar ainda passa', async () => {
  await semear([['campanhas/c1', mesa('mestre', 'ABC234', { excluindo: true })], [VINCULO, vinculo('ana', false)]]);
  await assertFails(gravar('zed', 'campanhas/c1/membros/zed', membro('zed', 'ABC234')));
  await semConvite('ABC234');
  await assertFails(gravar('mestre', 'convites/ABC234', { campanha_id: 'c1', mestre_uid: 'mestre' }));
  await assertFails(gravar('bia', 'campanhas/c1/vinculos/p9', vinculo('bia')));
  await assertFails(alterar('ana', VINCULO, { ativo: true }));
  await semear([[VINCULO, vinculo('ana')]]);
  await assertFails(gravar('ana', 'campanhas/c1/perfis/p1', perfil('ana')));
  await assertFails(gravar('ana', `${HISTORICO}/h2`, entrada('ana')));
  await assertFails(gravar('mestre', `${HISTORICO}/h3`, entrada('mestre', 'mestre')));
  await assertSucceeds(alterar('ana', VINCULO, { ativo: false }));
});

test('sequência completa de exclusão: marca, apaga o conteúdo e por último a campanha', async () => {
  // Marcar no mesmo lote das exclusões é negado: as regras leem o estado anterior ao lote.
  await assertFails(lote('mestre', [
    ['update', 'campanhas/c1', { excluindo: true }],
    ['delete', VINCULO],
  ]));
  await assertSucceeds(alterar('mestre', 'campanhas/c1', { excluindo: true }));
  // A própria inscrição sai primeiro para provar que a retomada não depende dela.
  await assertSucceeds(apagar('mestre', 'campanhas/c1/membros/mestre'));
  await assertSucceeds(ler('mestre', 'campanhas/c1'));
  await assertSucceeds(vinculosDoMestre('mestre'));
  await assertFails(listar('mestre', 'campanhas/c1/vinculos'));
  await assertSucceeds(listar('mestre', HISTORICO));
  await assertSucceeds(listar('mestre', 'campanhas/c1/membros'));
  await assertSucceeds(listar('mestre', 'campanhas/c1/perfis'));
  await assertSucceeds(lote('mestre', [
    ['delete', `${HISTORICO}/h1`],
    ['delete', VINCULO],
    ['delete', 'campanhas/c1/perfis/p1'],
    ['delete', 'campanhas/c1/membros/ana'],
    ['delete', 'campanhas/c1/membros/bia'],
    ['delete', 'convites/ABC234'],
  ]));
  await assertSucceeds(lote('mestre', [
    ['delete', 'campanhas/c1'],
    ['delete', 'users/mestre/campanhas/c1'],
  ]));
});

test('lote de 400 exclusões cabe no limite de get() das regras', async () => {
  const ids = Array.from({ length: 400 }, (_, i) => `${HISTORICO}/l${i}`);
  await ambiente.withSecurityRulesDisabled(async (ctx) => {
    const b = writeBatch(ctx.firestore());
    for (const id of ids) b.set(doc(ctx.firestore(), id), entrada('ana'));
    await b.commit();
  });
  await assertFails(lote('mestre', ids.map((id) => ['delete', id])));
  await assertSucceeds(alterar('mestre', 'campanhas/c1', { excluindo: true }));
  await assertSucceeds(lote('mestre', ids.map((id) => ['delete', id])));
});

// ---------- mesa recriada e saída do jogador ----------

test('mesa apagada fora de ordem e recriada por terceiro não lê ficha, vínculo nem histórico', async () => {
  await assertSucceeds(ler('mestre', FICHA));
  await assertSucceeds(alterar('mestre', 'campanhas/c1', { excluindo: true }));
  await assertSucceeds(apagar('mestre', 'campanhas/c1'));
  await assertSucceeds(gravar('zed', 'campanhas/c1', mesa('zed', 'DEF345')));
  await assertSucceeds(gravar('zed', 'campanhas/c1/membros/zed', membro('zed', 'DEF345', 'mestre')));
  await assertFails(ler('zed', FICHA));
  await assertFails(ler('zed', VINCULO));
  await assertFails(listar('zed', 'campanhas/c1/vinculos'));
  assert.equal((await assertSucceeds(vinculosDoMestre('zed'))).size, 0);
  await assertFails(ler('zed', `${HISTORICO}/h1`));
  await assertFails(listar('zed', HISTORICO));
  await assertFails(gravar('zed', `${HISTORICO}/h2`, entrada('zed', 'mestre')));
  await assertFails(gravar('zed', VINCULO, vinculo('zed', true, 'zed')));
  await assertFails(gravar('ana', 'campanhas/c1/perfis/p1', perfil('ana')));
  await assertSucceeds(alterar('zed', 'campanhas/c1', { excluindo: true }));
  await assertFails(apagar('zed', `${HISTORICO}/h1`));
  await assertFails(apagar('zed', VINCULO));
  await assertSucceeds(listar('ana', HISTORICO));
});

test('mestre não lê a ficha de quem saiu ou foi removido da mesa, com o vínculo ainda ativo', async () => {
  for (const autor of ['ana', 'mestre']) {
    await semear([['campanhas/c1/membros/ana', membro('ana', 'ABC234')]]);
    await assertSucceeds(ler('mestre', FICHA));
    await assertSucceeds(apagar(autor, 'campanhas/c1/membros/ana'));
    await assertFails(ler('mestre', FICHA));
  }
});

test('vínculo: mestre_uid é o da mesa ao criar e reativar, e não muda ao desativar', async () => {
  const novo = 'campanhas/c1/vinculos/p9';
  const { mestre_uid, ...semMestre } = vinculo('bia');
  await assertFails(gravar('bia', novo, semMestre));
  await assertFails(gravar('bia', novo, vinculo('bia', true, 'rui')));
  await assertSucceeds(gravar('bia', novo, vinculo('bia')));
  await assertFails(alterar('ana', VINCULO, { mestre_uid: 'rui' }));
  await assertFails(alterar('ana', VINCULO, { ativo: false, mestre_uid: 'rui' }));
  await assertFails(alterar('mestre', VINCULO, { ativo: false, mestre_uid: 'rui' }));
  await assertSucceeds(alterar('ana', VINCULO, { ativo: false }));
  await assertFails(alterar('ana', VINCULO, { ativo: true, mestre_uid: 'rui' }));
  await semear([[VINCULO, vinculo('ana', false, 'rui')]]);
  await assertFails(alterar('ana', VINCULO, { ativo: true }));
  await assertSucceeds(alterar('ana', VINCULO, { ativo: true, mestre_uid: 'mestre' }));
});

test('vínculo de outro mestre_uid não libera ficha, vínculo nem histórico ao mestre', async () => {
  await assertSucceeds(ler('mestre', FICHA));
  await semear([[VINCULO, vinculo('ana', true, 'rui')]]);
  await assertFails(ler('mestre', FICHA));
  await assertFails(ler('mestre', VINCULO));
  await assertFails(listar('mestre', HISTORICO));
  await assertFails(gravar('mestre', `${HISTORICO}/h3`, entrada('mestre', 'mestre')));
});

test('o histórico é apagado antes do vínculo ou no mesmo lote', async () => {
  await assertSucceeds(alterar('mestre', 'campanhas/c1', { excluindo: true }));
  await assertSucceeds(apagar('mestre', VINCULO));
  await assertFails(apagar('mestre', `${HISTORICO}/h1`));
});

// ---------- repetição de exclusões, código, data do histórico e perfil ----------

test('exclusão da mesa retomada: apagar de novo o que já saiu não derruba o lote', async () => {
  await assertSucceeds(alterar('mestre', 'campanhas/c1', { excluindo: true }));
  const conteudo = [
    ['delete', `${HISTORICO}/h1`],
    ['delete', VINCULO],
    ['delete', 'campanhas/c1/perfis/p1'],
    ['delete', 'campanhas/c1/membros/ana'],
    ['delete', 'convites/ABC234'],
  ];
  await assertSucceeds(lote('mestre', conteudo));
  await assertSucceeds(lote('mestre', conteudo));
  await assertSucceeds(apagar('mestre', 'campanhas/c1'));
  await assertSucceeds(apagar('mestre', 'campanhas/c1'));
  await assertSucceeds(apagar('mestre', 'convites/ABC234'));
  await assertFails(apagar(null, 'campanhas/c1'));
  await assertFails(apagar(null, 'convites/ABC234'));
});

test('documento ausente não é apagável por quem não é da mesa', async () => {
  await semear([['campanhas/c1', mesa('mestre', 'ABC234', { excluindo: true })]]);
  for (const caminho of ['campanhas/c1/vinculos/p9', `${HISTORICO}/h9`, 'campanhas/c1/perfis/p9']) {
    await assertFails(apagar('zed', caminho));
    await assertFails(apagar('rui', caminho));
    await assertSucceeds(apagar('mestre', caminho));
  }
});

test('saída do jogador sem perfil gravado: desativa o vínculo e apaga o perfil no mesmo lote', async () => {
  await ambiente.withSecurityRulesDisabled((ctx) => deleteDoc(doc(ctx.firestore(), 'campanhas/c1/perfis/p1')));
  const saida = [['update', VINCULO, { ativo: false }], ['delete', 'campanhas/c1/perfis/p1']];
  await assertFails(lote('zed', saida));
  await assertSucceeds(lote('ana', saida));
  await assertSucceeds(lote('ana', saida));
});

// ---------- troca do código e retirada de jogador ----------

// Operações da troca de código da mesa c1: campanha, convite novo e exclusão do antigo.
const troca = (novo) => [
  ['update', 'campanhas/c1', { codigo: novo }],
  ['set', `convites/${novo}`, { campanha_id: 'c1', mestre_uid: 'mestre' }],
  ['delete', 'convites/ABC234'],
];

test('troca de código: o código antigo deixa de valer e o novo passa a valer', async () => {
  await assertSucceeds(lote('mestre', troca('GHJ456')));
  await assertFails(gravar('zed', 'campanhas/c1/membros/zed', membro('zed', 'ABC234')));
  await assertSucceeds(gravar('zed', 'campanhas/c1/membros/zed', membro('zed', 'GHJ456')));
});

test('retirada de jogador no mesmo lote da troca: o retirado perde a mesa, os outros não', async () => {
  await assertSucceeds(ler('ana', 'campanhas/c1'));
  await assertSucceeds(lote('mestre', [...troca('GHJ456'), ['delete', 'campanhas/c1/membros/ana']]));
  await assertFails(ler('ana', 'campanhas/c1'));
  await assertSucceeds(ler('bia', 'campanhas/c1'));
});

test('troca de código exige o convite novo e a exclusão do antigo no mesmo lote', async () => {
  const [campanha, conviteNovo] = troca('GHJ456');
  await assertFails(alterar('mestre', 'campanhas/c1', { codigo: 'GHJ456' }));
  await assertFails(lote('mestre', [campanha]));
  await assertFails(lote('mestre', [campanha, conviteNovo]));
});

test('troca de código: convite novo de outra mesa ou código já em uso é negado', async () => {
  const [campanha, , antigo] = troca('GHJ456');
  await assertFails(lote('mestre', [
    campanha, ['set', 'convites/GHJ456', { campanha_id: 'c2', mestre_uid: 'mestre' }], antigo,
  ]));
  await assertFails(lote('mestre', troca('XYZ789')));
  assert.equal((await ler('zed', 'convites/XYZ789')).data().campanha_id, 'c2');
  // Convite já existente, sem `set` no lote: só a conferência de `codigoTrocado()` nega.
  for (const dados of [{ campanha_id: 'c2', mestre_uid: 'mestre' }, { campanha_id: 'c1', mestre_uid: 'rui' }]) {
    await semear([['convites/GHJ456', dados]]);
    await assertFails(lote('mestre', [campanha, antigo]));
  }
});

test('troca de código só aceita 6 caracteres do alfabeto de convite, em texto', async () => {
  // Com o convite gravado no lote, só o formato do código impede a troca.
  for (const codigo of ['abc123', 'GHJ45', 'GHJ4567', 'GHJ45O']) {
    await assertFails(lote('mestre', troca(codigo)));
  }
  // Barra não forma id de convite.
  await assertFails(lote('mestre', [['update', 'campanhas/c1', { codigo: 'GHJ/45' }], ['delete', 'convites/ABC234']]));
  // Convite semeado: só o tipo do valor impede a troca para número.
  await semear([['convites/234567', { campanha_id: 'c1', mestre_uid: 'mestre' }]]);
  await assertFails(lote('mestre', [['update', 'campanhas/c1', { codigo: 234567 }], ['delete', 'convites/ABC234']]));
});

test('troca de código: jogador e mestre de outra mesa são negados', async () => {
  await assertFails(lote('ana', troca('GHJ456')));
  await assertFails(lote('rui', troca('GHJ456')));
  // Com os dois convites do próprio usuário, a negativa vem só da regra da campanha.
  const [, , antigo] = troca('GHJ456');
  for (const uid of ['ana', 'rui']) {
    await semear([
      ['convites/GHJ456', { campanha_id: 'c1', mestre_uid: uid }],
      ['convites/ABC234', { campanha_id: 'c1', mestre_uid: uid }],
    ]);
    await assertFails(lote(uid, [['update', 'campanhas/c1', { codigo: 'GHJ456' }], antigo]));
  }
});

test('troca de código é negada com a mesa em exclusão ou marcada no mesmo update', async () => {
  const [, conviteNovo, antigo] = troca('GHJ456');
  await assertFails(lote('mestre', [
    ['update', 'campanhas/c1', { codigo: 'GHJ456', excluindo: true }], conviteNovo, antigo,
  ]));
  await semear([['campanhas/c1', mesa('mestre', 'ABC234', { excluindo: true })]]);
  await assertFails(lote('mestre', troca('GHJ456')));
  // Com o convite semeado, a negativa vem da regra da campanha, não da criação do convite.
  await semear([['convites/GHJ456', { campanha_id: 'c1', mestre_uid: 'mestre' }]]);
  await assertFails(lote('mestre', [['update', 'campanhas/c1', { codigo: 'GHJ456' }], antigo]));
});

test('a própria inscrição é legível mesmo ausente; a de outro, não', async () => {
  const propria = await assertSucceeds(ler('zed', 'campanhas/c1/membros/zed'));
  assert.equal(propria.exists(), false);
  await assertFails(ler('zed', 'campanhas/c1/membros/ana'));
  await assertFails(ler(null, 'campanhas/c1/membros/ana'));
});

test('histórico exige `em` em texto não vazio', async () => {
  const { em, ...semData } = entrada('ana');
  await assertFails(gravar('ana', `${HISTORICO}/h2`, semData));
  await assertFails(gravar('ana', `${HISTORICO}/h2`, { ...semData, em: null }));
  await assertFails(gravar('ana', `${HISTORICO}/h2`, { ...semData, em: 1798500000000 }));
  await assertFails(gravar('ana', `${HISTORICO}/h2`, { ...semData, em: '' }));
  await assertSucceeds(gravar('ana', `${HISTORICO}/h2`, { ...semData, em: '2026-12-28T12:00:00.000Z' }));
});

test('perfil não é gravado por quem deixou a mesa', async () => {
  const destino = 'campanhas/c1/perfis/p1';
  await assertSucceeds(gravar('ana', destino, perfil('ana')));
  await assertSucceeds(apagar('ana', 'campanhas/c1/membros/ana'));
  await assertFails(gravar('ana', destino, { ...perfil('ana'), nome: 'Novo' }));
});

// ---------- histórico e vínculo inativo ----------

test('histórico do dono: passa na entrada e na saída; com o vínculo inativo é negado', async () => {
  const novo = 'campanhas/c1/vinculos/p9';
  // Entrada na mesa: o vínculo nasce no mesmo lote.
  await assertSucceeds(lote('bia', [['set', novo, vinculo('bia')], ['set', `${novo}/historico/entrada`, entrada('bia')]]));
  // Saída: o vínculo ainda estava ativo antes do lote.
  await assertSucceeds(lote('bia', [['update', novo, { ativo: false }], ['set', `${novo}/historico/saida`, entrada('bia')]]));
  await assertFails(gravar('bia', `${novo}/historico/tarde`, entrada('bia')));
  // Reativação no mesmo lote volta a passar.
  await assertSucceeds(lote('bia', [['update', novo, { ativo: true }], ['set', `${novo}/historico/volta`, entrada('bia')]]));
});

test('depois da remoção pelo mestre, o dono não grava; o mestre segue como antes', async () => {
  await semear([[VINCULO, vinculo('ana', false)]]);
  await assertFails(gravar('ana', `${HISTORICO}/h2`, entrada('ana')));
  await assertFails(lote('ana', [['update', VINCULO, { ativo: false }], ['set', `${HISTORICO}/h2`, entrada('ana')]]));
  await assertSucceeds(gravar('mestre', `${HISTORICO}/h3`, entrada('mestre', 'mestre')));
});

// ---------- compartilhados ----------

const CODIGO = 'ABCDEFGHJKMN';
const COMPARTILHADA = `compartilhados/${CODIGO}`;
const VEDADOS = ['notas', 'campanha_id', 'campanha_dono', 'mesas_anteriores'];

// Documento de ficha compartilhada da ana.
const compartilhada = (extra = {}) => ({
  tipo: 'ficha', versao: 1, dono_uid: 'ana', ficha_id: 'p1', ficha: { id: 'p1', nome: 'Ficha' },
  atualizado_em: '2026-12-29T12:00:00.000Z', ...extra,
});

// Consulta de compartilhados filtrada pelo `dono_uid`.
const compartilhadosDe = (uid, dono) => getDocs(query(collection(como(uid), 'compartilhados'), where('dono_uid', '==', dono)));

test('compartilhada: anônimo e outra conta leem pelo código, sem listar', async () => {
  await semear([[COMPARTILHADA, compartilhada()]]);
  for (const uid of [null, 'bia']) {
    await assertSucceeds(ler(uid, COMPARTILHADA));
    await assertFails(listar(uid, 'compartilhados'));
    await assertFails(compartilhadosDe(uid, 'ana'));
  }
});

test('compartilhada: o dono lista as próprias', async () => {
  await semear([[COMPARTILHADA, compartilhada()]]);
  const achadas = await assertSucceeds(compartilhadosDe('ana', 'ana'));
  assert.equal(achadas.size, 1);
});

test('compartilhada: a conta cria a própria; anônimo e dono alheio são negados', async () => {
  await assertFails(gravar(null, COMPARTILHADA, compartilhada()));
  await assertFails(gravar('bia', COMPARTILHADA, compartilhada()));
  await assertSucceeds(gravar('ana', COMPARTILHADA, compartilhada()));
});

test('compartilhada: código fora do formato é negado', async () => {
  for (const codigo of ['ABC234', 'ABCDEFGHJKMO', 'abcdefghjkmn']) {
    await assertFails(gravar('ana', `compartilhados/${codigo}`, compartilhada()));
  }
});

test('compartilhada: campo a mais ou tipo errado é negado', async () => {
  for (const extra of [{ outro: 1 }, { tipo: 'outra' }, { versao: 2 }, { ficha: 'texto' }, { ficha: [] }]) {
    await assertFails(gravar('ana', COMPARTILHADA, compartilhada(extra)));
  }
});

test('compartilhada: campo vedado na ficha é negado ao criar e ao atualizar', async () => {
  for (const campo of VEDADOS) {
    await assertFails(gravar('ana', COMPARTILHADA, compartilhada({ ficha: { id: 'p1', [campo]: 'x' } })));
  }
  await semear([[COMPARTILHADA, compartilhada()]]);
  for (const campo of VEDADOS) {
    await assertFails(alterar('ana', COMPARTILHADA, { ficha: { id: 'p1', [campo]: 'x' } }));
  }
});

test('compartilhada: `ficha.id` diferente de `ficha_id` é negado', async () => {
  await assertFails(gravar('ana', COMPARTILHADA, compartilhada({ ficha: { id: 'p2' } })));
  await semear([[COMPARTILHADA, compartilhada()]]);
  await assertFails(alterar('ana', COMPARTILHADA, { ficha: { id: 'p2' } }));
});

test('compartilhada: o dono atualiza a ficha; não troca dono nem ficha, e outra conta não atualiza', async () => {
  await semear([[COMPARTILHADA, compartilhada()]]);
  const nova = { ficha: { id: 'p1', nome: 'Nova' }, atualizado_em: '2026-12-29T13:00:00.000Z' };
  await assertSucceeds(alterar('ana', COMPARTILHADA, nova));
  await assertFails(alterar('ana', COMPARTILHADA, { dono_uid: 'bia' }));
  await assertFails(alterar('ana', COMPARTILHADA, { ficha_id: 'p2', ficha: { id: 'p2' } }));
  await assertFails(alterar('bia', COMPARTILHADA, nova));
  await assertFails(gravar('bia', COMPARTILHADA, compartilhada({ dono_uid: 'bia' })));
  await assertFails(alterar(null, COMPARTILHADA, nova));
});

test('compartilhada: só o dono apaga; apagar documento ausente passa', async () => {
  await semear([[COMPARTILHADA, compartilhada()]]);
  await assertFails(apagar('bia', COMPARTILHADA));
  await assertFails(apagar(null, COMPARTILHADA));
  await assertSucceeds(apagar('ana', COMPARTILHADA));
  await assertSucceeds(apagar('ana', COMPARTILHADA));
  await assertFails(apagar(null, COMPARTILHADA));
});
