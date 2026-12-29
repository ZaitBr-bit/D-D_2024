// Regras puras de campanha: sem DOM, sem Firestore e sem ler `char`.
// As fichas recebidas podem ser de outra pessoa: nenhum formato faz estas funções lançarem.
import { classesDe, nivelTotal } from './regras-multiclasse.js';

// Sem 0/O/1/I/L, que se confundem quando o código é ditado.
const ALFABETO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const TAMANHO_CODIGO = 6;

// Devolve o valor como texto; o que não for string ou número vira ''.
const texto = (v) => (typeof v === 'string' || Number.isFinite(v) ? String(v) : '');

// Devolve o valor como número finito; o que não for número ou texto numérico vira 0.
const numero = (v) => ((typeof v === 'string' || typeof v === 'number') && Number.isFinite(Number(v)) ? Number(v) : 0);

// Devolve o valor se for um objeto comum; senão, um objeto vazio.
const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

// Byte aleatório (0 a 255) do gerador criptográfico.
const byteSeguro = () => crypto.getRandomValues(new Uint8Array(1))[0];

/** Gera um código de `tamanho` caracteres; `sortearByte` devolve um inteiro de 0 a 255. */
export function gerarCodigoConvite(sortearByte = byteSeguro, tamanho = TAMANHO_CODIGO) {
  let codigo = '';
  // 5 bits dão 32 valores para 31 caracteres: o valor sem caractere é sorteado de novo, sem viés.
  while (codigo.length < tamanho) codigo += ALFABETO_CODIGO[sortearByte() & 31] ?? '';
  return codigo;
}

/** Põe o código digitado na forma canônica: maiúsculas, sem espaço nem hífen. */
export function normalizarCodigo(codigo) {
  return texto(codigo).toUpperCase().replace(/[\s-]/g, '');
}

/** Confere só o formato do código; a existência do documento é conferida no Firestore. */
export function codigoValido(codigo, tamanho = TAMANHO_CODIGO) {
  const c = normalizarCodigo(codigo);
  return c.length === tamanho && [...c].every((ch) => ALFABETO_CODIGO.includes(ch));
}

/** Monta o link de convite da mesa. */
export function linkDeConvite(base, codigo) {
  return `${base}#entrar/${normalizarCodigo(codigo)}`;
}

/** Papel do usuário na mesa; o mestre vem de `mestre_uid`, não da inscrição (editável pelo membro). */
export function papelNaCampanha(campanha, membros, uid) {
  if (!uid || !campanha) return null;
  if (campanha.mestre_uid === uid) return 'mestre';
  return Array.isArray(membros) && membros.some((m) => m?.uid === uid) ? 'jogador' : null;
}

// Classes da ficha com os campos saneados, no formato de `classesDe`.
function classesSeguras(p) {
  const ficha = objeto(p);
  // Sanea uma entrada de classe (ou os campos escalares da ficha legada).
  const limpar = (c) => ({ classe: texto(c.classe), subclasse: texto(c.subclasse), nivel: numero(c.nivel) });
  const classes = Array.isArray(ficha.classes) ? ficha.classes.map((c) => limpar(objeto(c))) : [];
  return classesDe({ ...limpar(ficha), classes }).filter((c) => c.classe);
}

// Texto das classes, ex.: "Mago 5 / Paladino 3"; '—' sem classe.
function rotuloDeClasses(classes) {
  return classes.map((c) => (c.nivel ? `${c.classe} ${c.nivel}` : c.classe)).join(' / ') || '—';
}

/** Reduz a ficha aos campos do cartão do mestre; a CA fica fora porque `calcCA` depende de `window`. */
export function resumoDoPersonagem(p) {
  const ficha = objeto(p);
  const classes = classesSeguras(ficha);
  return {
    id: texto(ficha.id),
    nome: texto(ficha.nome) || 'Sem nome',
    dono_uid: texto(ficha.dono_uid),
    classe: rotuloDeClasses(classes),
    nivel: nivelTotal({ classes }),
    pvAtual: numero(ficha.pv_atual),
    pvMax: numero(ficha.pv_max_override || ficha.pv_max),
    condicoes: Array.isArray(ficha.condicoes) ? ficha.condicoes.filter((c) => typeof c === 'string') : [],
    atualizado_em: texto(ficha.atualizado_em),
  };
}

/** Nova lista com a menor fração de PV primeiro e, no empate, por nome. */
export function ordenarParaMestre(resumos) {
  // Fração de PV restante; sem PV máximo conta como cheio.
  const fracao = (r) => (numero(r.pvMax) > 0 ? numero(r.pvAtual) / numero(r.pvMax) : 1);
  return (Array.isArray(resumos) ? resumos : [])
    .filter((r) => r && typeof r === 'object')
    .sort((a, b) => fracao(a) - fracao(b) || texto(a.nome).localeCompare(texto(b.nome), 'pt-BR'));
}

/** O que os outros jogadores veem da ficha; `imagem` só passa se for `data:image/`. */
export function perfilPublico(p) {
  const ficha = objeto(p);
  const imagem = texto(ficha.imagem);
  return {
    nome: texto(ficha.nome) || 'Sem nome',
    classe: rotuloDeClasses(classesSeguras(ficha)),
    imagem: imagem.startsWith('data:image/') ? imagem : '',
  };
}

/** Cópia rasa da ficha sem os campos que a ligam a uma mesa. */
export function semVinculoDeMesa(p) {
  const { campanha_id, campanha_dono, mesas_anteriores, ...resto } = objeto(p);
  return resto;
}
