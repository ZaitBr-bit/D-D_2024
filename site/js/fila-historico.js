// ============================================================
// Fila local do histórico da mesa, sem Firebase: a entrada é gravada no próprio salvamento.
// O envio é de campanha.js.
// ============================================================
import { getUsuario } from './auth.js';
import { compararFichas, juntarEntradas } from './regras-historico-mesa.js';

const CHAVE = 'campanha_fila_historico';
/** Salvamentos neste intervalo, a partir do primeiro, viram uma entrada só. */
export const JANELA_MS = 3000;
const MAX_ENTRADAS = 300;

let _relogio = null;
let _prazo = 0;

/** Entradas ainda não confirmadas na nuvem. */
export function lerFilaHistorico() {
  try {
    const fila = JSON.parse(localStorage.getItem(CHAVE) || '[]');
    return Array.isArray(fila) ? fila.filter((e) => e && typeof e === 'object') : [];
  } catch {
    return [];
  }
}

/** Grava a fila; sem espaço no armazenamento, o salvamento da ficha segue. */
export function gravarFilaHistorico(fila) {
  const excesso = fila.length - MAX_ENTRADAS;
  if (excesso > 0) console.warn(`Mesa: fila do histórico cheia, ${excesso} entrada(s) antiga(s) descartada(s).`);
  try {
    localStorage.setItem(CHAVE, JSON.stringify(fila.slice(-MAX_ENTRADAS)));
  } catch (err) {
    console.warn('Mesa: histórico não guardado:', err?.message);
  }
}

/** Descarta as entradas não enviadas da ficha `pid` (com `cid`, só as da mesa); ficam as de versão até `ate`. */
export function descartarEntradas(pid, cid, ate) {
  const fila = lerFilaHistorico();
  const resto = fila.filter((e) => e.pid !== pid || (cid && e.cid !== cid)
    || Boolean(ate) && Date.parse(e.versao) <= Date.parse(ate));
  if (resto.length !== fila.length) gravarFilaHistorico(resto);
}

/** Id gerado no aparelho: reenviar a mesma entrada não a duplica. */
export function novoIdDeEntrada() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Envia a fila após o prazo; um pedido mais próximo substitui o agendado. */
export function agendarEnvioDoHistorico(prazoMs = JANELA_MS + 100) {
  const prazo = Date.now() + prazoMs;
  if (_relogio && _prazo <= prazo) return;
  clearTimeout(_relogio);
  _prazo = prazo;
  _relogio = setTimeout(() => {
    _relogio = null;
    import('./campanha.js')
      .then((m) => m.processarFilaHistorico())
      .catch((err) => console.warn('Mesa: histórico não enviado:', err?.message));
  }, prazoMs);
  // Sob o Node o temporizador não segura o processo dos testes.
  _relogio?.unref?.();
}

/** Anota o que o salvamento mudou numa ficha que já estava na mesa. Nunca lança. */
export function registrarAlteracao(p, anterior) {
  try {
    const cid = p?.campanha_id;
    const dono = p?.campanha_dono;
    if (!cid || !dono || anterior?.campanha_id !== cid) return;
    // Ficha vinculada por outra conta neste aparelho: nada é anotado.
    const uid = getUsuario()?.uid;
    if (uid && uid !== dono) return;
    const mudancas = compararFichas(anterior, p);
    if (!mudancas.length) return;

    const agora = Date.now();
    const em = new Date(agora).toISOString();
    const fila = lerFilaHistorico();
    const i = fila.findLastIndex((e) => e.pid === p.id);
    const aberta = fila[i];
    if (aberta && !aberta.enviando && aberta.cid === cid && aberta.dono === dono && agora - aberta.criada < JANELA_MS) {
      const juntas = juntarEntradas(aberta.mudancas, mudancas);
      if (juntas.length) fila[i] = { ...aberta, em, versao: p.atualizado_em, mudancas: juntas };
      else fila.splice(i, 1);
    } else {
      fila.push({ id: novoIdDeEntrada(), cid, pid: p.id, dono, em, versao: p.atualizado_em, criada: agora, mudancas });
    }
    gravarFilaHistorico(fila);
    if (uid) agendarEnvioDoHistorico();
  } catch (err) {
    console.warn('Mesa: alteração não anotada:', err?.message);
  }
}
