// ============================================================
// Passo 7: detalhes pessoais e idiomas
// Extraido de site/js/pages/creator.js sem alteracao de comportamento.
// ============================================================
import { ATRIBUTOS_NOMES, CLASSES_INFO } from '../dados-classes.js';
import { calcMod, calcPVNivel1, descreverCapacidadeCarga, escHtml, getTamanho, processarImagemArquivo, toast } from '../utils.js';
import { tamanhoParaCarga } from '../regras-carga.js';
import { origensIniciadoEmMagia } from '../regras-criacao-troca.js';
import { regraIdiomasPorNome } from './comum.js';
import { aoMudarCriacao, dadosCache, personagem } from './wizard.js';

// ============================================================
// PASSO 7: DETALHES
// ============================================================

/** Regra de idiomas do personagem em criação. */
function obterRegraIdiomasAtual() {
  return regraIdiomasPorNome(dadosCache.antecedentes, dadosCache.especies, personagem.antecedente, personagem.especie);
}

function sanitizarIdiomasSelecionados(listaIdiomas, regraIdiomas) {
  const obrigatoriosSet = new Set(regraIdiomas.obrigatorios);
  const opcoesSet = new Set(regraIdiomas.opcoes);
  const entrada = Array.isArray(listaIdiomas) ? listaIdiomas : [];

  const adicionais = [...new Set(
    entrada.filter(i => !obrigatoriosSet.has(i) && opcoesSet.has(i))
  )].slice(0, regraIdiomas.maxAdicionais);

  return [...regraIdiomas.obrigatorios, ...adicionais];
}

export function renderStepDetalhes(el) {
  const info = CLASSES_INFO[personagem.classe];
  const modCon = calcMod(personagem.atributos.constituicao);
  const pvCalc = info ? calcPVNivel1(info.dado_vida, modCon) 
    + (personagem.especie === 'Anão' ? (personagem.nivel || 1) : 0) 
    + ((personagem.talentos || []).some(t => (typeof t === 'string' ? t : t.nome) === 'Vigoroso') ? (personagem.nivel || 1) * 2 : 0)
    : 0;
  const semPassoMagias = !info?.conjurador && !origensIniciadoEmMagia(personagem).length;
  const regraIdiomas = obterRegraIdiomasAtual();
  const obrigatoriosIdiomasSet = new Set(regraIdiomas.obrigatorios);

  // Saneamento: aplica a regra atual de idiomas ao estado do personagem
  personagem.idiomas = sanitizarIdiomasSelecionados(personagem.idiomas, regraIdiomas);

  // Detectar se a espécie permite escolha de tamanho
  const espData = dadosCache.especies?.find(e => e.nome === personagem.especie);
  const textoEsp = espData?.texto_completo || '';
  const permiteTamanhoEscolha = /Médio.*ou Pequeno|Pequeno.*ou Médio/i.test(textoEsp);

  // Tamanho: usar o salvo, ou detectar do texto da espécie
  if (!personagem.tamanho && espData) {
    if (permiteTamanhoEscolha) {
      personagem.tamanho = 'Médio'; // padrao quando ha escolha
    } else {
      personagem.tamanho = getTamanho(textoEsp) || 'Médio';
    }
  }

  // Construir HTML de escolha de tamanho (fora do template literal para evitar conflito de backticks)
  let tamanhoCardHtml = '';
  if (permiteTamanhoEscolha) {
    const matchMedio = textoEsp.match(/Médio\s*\(([^)]+)\)/);
    const matchPequeno = textoEsp.match(/Pequeno\s*\(([^)]+)\)/);
    const alturaMedio = matchMedio ? matchMedio[1] : 'cerca de 1,20-2,10 metros';
    const alturaPequeno = matchPequeno ? matchPequeno[1] : 'cerca de 0,60-1,20 metro';
    const borderMedio = personagem.tamanho === 'Médio' ? 'var(--primary)' : 'var(--border-light)';
    const borderPequeno = personagem.tamanho === 'Pequeno' ? 'var(--primary)' : 'var(--border-light)';
    const _forcaCarga = personagem.atributos?.forca || 0;
    tamanhoCardHtml = `
    <div class="card mb-2">
      <div class="card-header"><h3>Tamanho da Criatura</h3></div>
      <div class="info-box info" style="font-size:0.85rem">
        A espécie <strong>${escHtml(personagem.especie)}</strong> permite escolher entre Médio ou Pequeno.
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
        <div style="border:2px solid ${borderMedio};border-radius:8px;padding:10px;cursor:pointer;transition:border-color 0.2s" data-tamanho-card="Médio">
          <label class="form-check" style="font-weight:700;font-size:0.95rem;margin-bottom:4px">
            <input type="radio" name="det-tamanho" value="Médio" ${personagem.tamanho === 'Médio' ? 'checked' : ''}> Médio
          </label>
          <div style="font-size:0.8rem;color:var(--text-muted)">
            <div>Altura: ${escHtml(alturaMedio)}</div>
            <div>Espaço em combate: 1,5 x 1,5 m</div>
            <div>Capacidade de carga: <strong>${descreverCapacidadeCarga(_forcaCarga, 'Médio')}</strong></div>
          </div>
        </div>
        <div style="border:2px solid ${borderPequeno};border-radius:8px;padding:10px;cursor:pointer;transition:border-color 0.2s" data-tamanho-card="Pequeno">
          <label class="form-check" style="font-weight:700;font-size:0.95rem;margin-bottom:4px">
            <input type="radio" name="det-tamanho" value="Pequeno" ${personagem.tamanho === 'Pequeno' ? 'checked' : ''}> Pequeno
          </label>
          <div style="font-size:0.8rem;color:var(--text-muted)">
            <div>Altura: ${escHtml(alturaPequeno)}</div>
            <div>Espaço em combate: 1,5 x 1,5 m</div>
            <div>Capacidade de carga: <strong>${descreverCapacidadeCarga(_forcaCarga, 'Pequeno')}</strong></div>
          </div>
        </div>
      </div>
      <div class="info-box" style="font-size:0.78rem;margin-top:8px;background:var(--bg-hover)">
        <strong>Diferenças de tamanho:</strong> Ambos ocupam o mesmo espaco em combate e possuem a mesma capacidade de carga.
        Algumas habilidades e magias referenciam o tamanho relativo da criatura (ex: mover-se pelo espaco de criaturas maiores, Imobilizar, Empurrar).
      </div>
    </div>
    `;
  } else {
    // Especie com tamanho fixo - exibir informacao somente leitura
    const matchAltura = textoEsp.match(/(?:Médio|Pequeno|Grande)\s*\(([^)]+)\)/);
    const alturaFixa = matchAltura ? matchAltura[1] : '';
    const tamanhoFixo = personagem.tamanho || 'Médio';
    const espacoCombate = tamanhoFixo === 'Pequeno' ? '1,5 x 1,5 m' : (tamanhoFixo === 'Grande' ? '3 x 3 m' : '1,5 x 1,5 m');
    const _forcaCargaFixo = personagem.atributos?.forca || 0;
    const _carga = tamanhoParaCarga(tamanhoFixo, personagem.especie);
    const _capFixo = descreverCapacidadeCarga(_forcaCargaFixo, _carga.tamanho)
      + (_carga.traco ? ` — ${escHtml(_carga.traco)}: conta como ${escHtml(_carga.tamanho)}` : '');
    tamanhoCardHtml = `
    <div class="card mb-2">
      <div class="card-header"><h3>Tamanho da Criatura</h3></div>
      <div style="border:2px solid var(--primary);border-radius:8px;padding:10px;margin-top:4px">
        <div style="font-weight:700;font-size:0.95rem;margin-bottom:4px">${escHtml(tamanhoFixo)}</div>
        <div style="font-size:0.8rem;color:var(--text-muted)">
          ${alturaFixa ? '<div>Altura: ' + escHtml(alturaFixa) + '</div>' : ''}
          <div>Espaço em combate: ${espacoCombate}</div>
          <div>Capacidade de carga: <strong>${_capFixo}</strong></div>
        </div>
      </div>
    </div>
    `;
  }

  el.innerHTML = `
    <h3 style="margin-bottom:12px">Detalhes do Personagem</h3>

    <div class="card mb-2">
      <div class="row gap-1">
        <div class="col" style="flex:2">
          <div class="form-group">
            <label class="form-label">Nome do Personagem</label>
            <input type="text" class="form-input" id="det-nome" value="${escHtml(personagem.nome)}" placeholder="Nome do seu personagem">
          </div>
        </div>
        <div class="col" style="flex:0 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px">
          <div class="char-avatar" id="det-imagem-preview" style="width:56px;height:56px;font-size:1.4rem">
            ${personagem.imagem ? `<img src="${escHtml(personagem.imagem)}" alt="">` : escHtml((personagem.nome || personagem.classe || '?').charAt(0).toUpperCase() || '?')}
          </div>
          <div style="display:flex;gap:4px">
            <button type="button" class="btn btn-sm btn-secondary" id="det-imagem-btn">Foto</button>
            <button type="button" class="btn btn-sm btn-danger" id="det-imagem-remover" title="Remover imagem" style="${personagem.imagem ? '' : 'display:none'}">&times;</button>
          </div>
          <input type="file" accept="image/*" id="det-imagem-input" style="display:none">
        </div>
      </div>

      <div class="info-box success">
        <strong>Resumo:</strong>
        ${escHtml(personagem.especie)} ${escHtml(personagem.classe)} ${personagem.subclasse ? `(${escHtml(personagem.subclasse)})` : ''} |
        Antecedente: ${escHtml(personagem.antecedente)} |
        PV: ${pvCalc} |
        Talento: ${escHtml(personagem.talentos.join(', ')) || 'Nenhum'}
        ${(personagem.iniciado_em_magia_instancias || []).filter(im => im.lista).map(im => `<br>Iniciado em Magia (${escHtml(im.lista)}): Atributo ${escHtml(ATRIBUTOS_NOMES[im.atributo] || im.atributo)} | Truques: ${escHtml((im.truques||[]).join(', '))} | Magia: ${escHtml(im.magia)}`).join('')}
      </div>
      ${semPassoMagias ? '<p style="font-size:0.85rem;color:var(--text-muted)">Se possuir magias de outras fontes (talento, espécie, etc.) você poderá adicioná-las na ficha depois.</p>' : ''}
    </div>

    <!-- Tamanho da Criatura -->
    ${tamanhoCardHtml}

    <!-- Idiomas -->
    <div class="card mb-2">
      <div class="card-header"><h3>Idiomas</h3></div>
      <div class="info-box info" style="font-size:0.85rem">
        Regra validada pelo Livro do Jogador 2024: idiomas da origem (Comum + adicionais).
        <div id="det-idiomas-contador" style="margin-top:4px">Selecionados: <strong>${personagem.idiomas.filter(i => !obrigatoriosIdiomasSet.has(i)).length}/${regraIdiomas.maxAdicionais}</strong></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px" id="det-idiomas-grid">
        ${[...regraIdiomas.obrigatorios, ...regraIdiomas.opcoes].map(idioma => {
          const selecionado = personagem.idiomas.includes(idioma);
          const ehObrigatorio = obrigatoriosIdiomasSet.has(idioma);
          const atingiuLimite = personagem.idiomas.filter(i => !obrigatoriosIdiomasSet.has(i)).length >= regraIdiomas.maxAdicionais;
          return `
            <label class="form-check" style="min-width:160px;${ehObrigatorio ? 'opacity:0.6' : ''}">
              <input type="checkbox" data-idioma="${escHtml(idioma)}" ${selecionado ? 'checked' : ''} ${ehObrigatorio ? 'disabled' : ''} ${(!ehObrigatorio && !selecionado && atingiuLimite) ? 'disabled' : ''}> ${escHtml(idioma)}
            </label>`;
        }).join('')}
      </div>
    </div>

    <!-- Alinhamento -->
    <div class="card mb-2">
      <div class="card-header"><h3>Alinhamento</h3></div>
      <div class="info-box info" style="font-size:0.85rem">
        O alinhamento descreve as atitudes eticas e morais do personagem.
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:8px" id="det-alinhamento-grid">
        ${[
          { valor: 'OB', label: 'Ordeiro e Bom' },
          { valor: 'NB', label: 'Neutro e Bom' },
          { valor: 'CB', label: 'Caotico e Bom' },
          { valor: 'ON', label: 'Ordeiro e Neutro' },
          { valor: 'N',  label: 'Neutro' },
          { valor: 'CN', label: 'Caotico e Neutro' },
          { valor: 'OM', label: 'Ordeiro e Mau' },
          { valor: 'NM', label: 'Neutro e Mau' },
          { valor: 'CM', label: 'Caotico e Mau' }
        ].map(a => `
          <div class="opcao-card ${personagem.alinhamento === a.valor ? 'selecionada' : ''}" data-alinhamento="${escHtml(a.valor)}" style="cursor:pointer;text-align:center;padding:8px 4px">
            <div class="opcao-nome" style="font-size:0.8rem">${escHtml(a.label)}</div>
            <div class="opcao-resumo" style="font-size:0.7rem;color:var(--text-muted)">${escHtml(a.valor)}</div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="card mb-2">
      <div class="card-header"><h3>Aparencia e Personalidade</h3></div>
      <div class="form-group">
        <label class="form-label">Aparencia</label>
        <textarea class="form-textarea" id="det-aparencia" rows="2" placeholder="Descreva a aparencia...">${escHtml(personagem.aparencia)}</textarea>
      </div>
      <div class="row gap-1">
        <div class="col-2">
          <div class="form-group">
            <label class="form-label">Traços de Personalidade</label>
            <textarea class="form-textarea" id="det-personalidade" rows="2">${escHtml(personagem.personalidade)}</textarea>
          </div>
        </div>
        <div class="col-2">
          <div class="form-group">
            <label class="form-label">Ideais</label>
            <textarea class="form-textarea" id="det-ideais" rows="2">${escHtml(personagem.ideais)}</textarea>
          </div>
        </div>
      </div>
      <div class="row gap-1">
        <div class="col-2">
          <div class="form-group">
            <label class="form-label">Lacos</label>
            <textarea class="form-textarea" id="det-lacos" rows="2">${escHtml(personagem.lacos)}</textarea>
          </div>
        </div>
        <div class="col-2">
          <div class="form-group">
            <label class="form-label">Defeitos</label>
            <textarea class="form-textarea" id="det-defeitos" rows="2">${escHtml(personagem.defeitos)}</textarea>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="form-group">
        <label class="form-label">Historia do Personagem</label>
        <textarea class="form-textarea" id="det-historia" rows="4" placeholder="Conte a historia do seu personagem...">${escHtml(personagem.historia_personagem)}</textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Notas</label>
        <textarea class="form-textarea" id="det-notas" rows="3" placeholder="Notas livres...">${escHtml(personagem.notas)}</textarea>
      </div>
    </div>
  `;

  // Validação interativa de idiomas por regra dinâmica
  const atualizarEstadoIdiomas = () => {
    const checks = [...document.querySelectorAll('[data-idioma]')];
    const selecionadosAdicionais = checks.filter(c => !obrigatoriosIdiomasSet.has(c.dataset.idioma) && c.checked).length;

    checks.forEach(c => {
      const ehObrigatorio = obrigatoriosIdiomasSet.has(c.dataset.idioma);
      if (ehObrigatorio) return;
      if (!c.checked && selecionadosAdicionais >= regraIdiomas.maxAdicionais) c.disabled = true;
      else c.disabled = false;
    });

    const contador = document.getElementById('det-idiomas-contador');
    if (contador) {
      contador.innerHTML = `Selecionados: <strong>${selecionadosAdicionais}/${regraIdiomas.maxAdicionais}</strong>`;
    }
  };

  document.querySelectorAll('[data-idioma]').forEach(cb => {
    cb.addEventListener('change', () => {
      const checks = [...document.querySelectorAll('[data-idioma]')];
      const selecionadosAdicionais = checks.filter(c => !obrigatoriosIdiomasSet.has(c.dataset.idioma) && c.checked).length;
      if (selecionadosAdicionais > regraIdiomas.maxAdicionais) {
        cb.checked = false;
        toast(`Você pode selecionar no máximo ${regraIdiomas.maxAdicionais} idioma(s) adicional(is).`, 'error');
      }
      atualizarEstadoIdiomas();
    });
  });

  atualizarEstadoIdiomas();

  // Eventos de selecao de tamanho (click no card seleciona o radio e atualiza visual)
  document.querySelectorAll('[data-tamanho-card]').forEach(card => {
    card.addEventListener('click', () => {
      const valor = card.dataset.tamanhoCard;
      const radio = card.querySelector('input[type="radio"]');
      if (radio) radio.checked = true;
      personagem.tamanho = valor;
      // Atualizar bordas visuais
      document.querySelectorAll('[data-tamanho-card]').forEach(c => {
        c.style.borderColor = c.dataset.tamanhoCard === valor ? 'var(--primary)' : 'var(--border-light)';
      });
    });
  });

  // Eventos de selecao de alinhamento
  document.querySelectorAll('[data-alinhamento]').forEach(card => {
    card.addEventListener('click', () => {
      const valor = card.dataset.alinhamento;
      personagem.alinhamento = valor;
      document.querySelectorAll('[data-alinhamento]').forEach(c => {
        c.classList.toggle('selecionada', c.dataset.alinhamento === valor);
      });
    });
  });

  document.getElementById('det-imagem-btn')?.addEventListener('click', () => {
    document.getElementById('det-imagem-input')?.click();
  });

  const detImagemInicial = () => (personagem.nome || personagem.classe || '?').charAt(0).toUpperCase() || '?';

  document.getElementById('det-imagem-input')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const { id } = personagem;
    const dataUrl = await processarImagemArquivo(file, 300);
    // O jogador começou outro personagem durante a carga.
    if (personagem.id !== id) return;
    if (!dataUrl) {
      toast('Não foi possível processar essa imagem', 'error');
      return;
    }
    personagem.imagem = dataUrl;
    const preview = document.getElementById('det-imagem-preview');
    if (preview) preview.innerHTML = `<img src="${escHtml(dataUrl)}" alt="">`;
    const btnRemover = document.getElementById('det-imagem-remover');
    if (btnRemover) btnRemover.style.display = '';
    aoMudarCriacao();
  });

  document.getElementById('det-imagem-remover')?.addEventListener('click', () => {
    personagem.imagem = '';
    const preview = document.getElementById('det-imagem-preview');
    if (preview) preview.textContent = detImagemInicial();
    const btnRemover = document.getElementById('det-imagem-remover');
    if (btnRemover) btnRemover.style.display = 'none';
  });
}

const CAMPOS_TEXTO = {
  nome: 'det-nome', aparencia: 'det-aparencia', personalidade: 'det-personalidade', ideais: 'det-ideais',
  lacos: 'det-lacos', defeitos: 'det-defeitos', historia_personagem: 'det-historia', notas: 'det-notas',
};

/** Passa para o personagem os textos, idiomas e tamanho de Detalhes. Campo fora da tela não é alterado. */
export function coletarDetalhes() {
  for (const [campo, id] of Object.entries(CAMPOS_TEXTO)) {
    const el = document.getElementById(id);
    if (el) personagem[campo] = campo === 'nome' ? el.value.trim() : el.value;
  }

  // Alinhamento ja eh salvo interativamente via evento de clique

  if (document.getElementById('det-idiomas-grid')) {
    const marcados = [...document.querySelectorAll('[data-idioma]:checked')].map(cb => cb.dataset.idioma);
    personagem.idiomas = sanitizarIdiomasSelecionados(marcados, obterRegraIdiomasAtual());
  }

  // Coletar tamanho escolhido
  const tamanhoSel = document.querySelector('[name="det-tamanho"]:checked');
  if (tamanhoSel) personagem.tamanho = tamanhoSel.value;
}
