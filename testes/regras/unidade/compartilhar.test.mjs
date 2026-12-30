// Regras puras do compartilhamento de ficha: código, link e cópia publicada.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gerarCodigoFicha, codigoFichaValido, codigoDaEntrada, formatarCodigo, linkDaFicha, fichaPublica,
} from '../../../site/js/regras-compartilhar.js';

const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODIGO = 'ABCDEFGHJKMN';

test('código de ficha tem 12 caracteres do alfabeto', () => {
  for (let i = 0; i < 50; i++) {
    const c = gerarCodigoFicha();
    assert.equal(c.length, 12);
    assert.ok([...c].every((ch) => ALFABETO.includes(ch)), c);
  }
});

test('código de ficha aceita minúsculas, espaço e hífen', () => {
  assert.equal(codigoFichaValido('abcd-efgh jkmn'), true);
  assert.equal(codigoFichaValido('ABCD23'), false);
  assert.equal(codigoFichaValido('ABCDEFGHJKM0'), false);
  assert.equal(codigoFichaValido(null), false);
});

test('a entrada aceita o código ou o link inteiro e devolve o código canônico', () => {
  assert.equal(codigoDaEntrada('abcd-efgh jkmn'), CODIGO);
  assert.equal(codigoDaEntrada(`https://x.app/#compartilhada/${CODIGO}`), CODIGO);
  assert.equal(codigoDaEntrada('  https://x.app/sub/#compartilhada/abcd-efgh-jkmn \n'), CODIGO);
});

test('entrada com código curto, caractere fora do alfabeto ou outra rota devolve vazio', () => {
  assert.equal(codigoDaEntrada('ABCD23'), '');
  assert.equal(codigoDaEntrada('ABCD-EFGH-JKM0'), '');
  assert.equal(codigoDaEntrada(`https://x.app/#entrar/${CODIGO}`), '');
  assert.equal(codigoDaEntrada(''), '');
  assert.equal(codigoDaEntrada(undefined), '');
});

test('código exibido em grupos de 4', () => {
  assert.equal(formatarCodigo(CODIGO), 'ABCD-EFGH-JKMN');
  assert.equal(formatarCodigo('abcd efgh jkmn'), 'ABCD-EFGH-JKMN');
});

test('link da ficha usa a rota #compartilhada', () => {
  assert.equal(linkDaFicha('https://x.app/', CODIGO), `https://x.app/#compartilhada/${CODIGO}`);
});

test('a cópia publicada retira os campos vedados, mantém o resto e não altera o original', () => {
  const original = {
    id: 'p1', nome: 'Ana', imagem: 'data:image/png;base64,x', historia_personagem: 'h',
    itens_customizados: [{ nome: 'i' }], magias_customizadas: [{ nome: 'm' }],
    classes: [{ classe: 'Mago', nivel: 5 }],
    notas: 'segredo', campanha_id: 'c1', campanha_dono: 'ana', mesas_anteriores: ['c0'],
  };
  const antes = structuredClone(original);
  const publica = fichaPublica(original);
  const { notas, campanha_id, campanha_dono, mesas_anteriores, ...esperado } = antes;
  assert.deepEqual(publica, esperado);
  publica.classes[0].nivel = 20;
  publica.itens_customizados.push({});
  assert.deepEqual(original, antes);
});

test('cópia publicada não leva o histórico de níveis', () => {
  const ficha = { nome: 'A', historico_niveis: [{ nivel: 1, dados: {} }] };
  assert.equal('historico_niveis' in fichaPublica(ficha), false);
  assert.equal(ficha.historico_niveis.length, 1);
});
