import {
  EXERCICIOS, MUSCULOS, EQUIPAMENTOS, TIPOS, novaSerie, rotulos, infoExercicio, migrar, podar, treinoDaRotina, exerciciosDoTreino, marcas,
  atualizarRecordes, recordesDaSerie, textoRecorde, resumo, exercicioAnterior, seriesAnteriores, parearAnteriores, iniciaDescanso, evolucao,
  evolucaoSemanal, divisaoMuscular, porSemana, exerciciosFeitos, recentes, historicoExercicio, finalizar, num, fmt,
  recordesDoHistorico, norm, DIA, RETENCAO_DIAS, TIPOS_CARDIO, encerrarCardio, tempoCardio,
  inicioSemana, semanaVazia, CARDIO_MIN,
} from './logic.js';
import { ALIMENTOS } from './alimentos.js';
import { GRUPOS, corpoSvg } from './corpo.js';
import {
  ATIVIDADES, OBJETIVOS, AVISO, KCAL_G, deGramas, paraGramas, metas as calcularMetas, REFEICOES, chaveDia, msDia, somaDia, nutrientes, totais, recentesAlimentos, migrarDieta,
} from './dieta.js';

const CHAVE = 'treino-v1';
const app = document.getElementById('app'), cardioEl = document.getElementById('cardio');
let carregouMal = false; // antes de carregar(), que pode marcar
let estado = carregar();
let tela = { nome: estado.atual ? 'treino' : 'inicio' };
let editando = 'treino'; // 'rotina' | 'treino': para onde vão os campos dos blocos de exercício
let rascunho = null, rascunhoOriginal = ''; // rotina sendo editada; só vai para o estado ao salvar
let picker = null; // { sel: [], troca: índice ou null, busca, eq, mu }
let relog = { modo: 'timer', dur: 120 }, cron = { inicio: 0, acum: 0 };
let audio = null;
let dia = chaveDia(Date.now()), hojeVisto = dia, busca = null, abaAlimento = 'todos', itemEd = null, perfilEd = null; // aba Dieta: dia aberto, busca de alimento, item e metas em edição
let cardioAberto = false; // painel do cardio aberto ou minimizado (só tela, não vai para o estado)

// Sem `recordes` aqui: dados antigos sem esse campo têm os recordes reconstruídos em migrar().
function novo() { return { treinos: [], atual: null, custom: [], rotinas: [], descanso: 90, dieta: migrarDieta(null, Date.now()) }; }
function migrarTudo(e, agora) { return { ...migrar(e, agora), dieta: migrarDieta(e.dieta, agora) }; } // declaração: carregar() roda antes desta linha
function carregar() {
  const bruto = localStorage.getItem(CHAVE);
  // Cópia única dos dados antes da primeira migração para o formato novo (dá para voltar atrás).
  if (bruto && !localStorage.getItem(`${CHAVE}-antes-v2`)) localStorage.setItem(`${CHAVE}-antes-v2`, bruto);
  try { return migrarTudo({ ...novo(), ...JSON.parse(bruto) }, Date.now()); }
  catch {
    carregouMal = true;
    if (bruto) { localStorage.setItem(`${CHAVE}-erro-${Date.now()}`, bruto); alert('Não foi possível ler os dados salvos. Uma cópia foi guardada.'); }
    return { ...novo(), recordes: {} };
  }
}
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(estado)); }
  catch { alert('Não foi possível salvar. Exporte um backup.'); }
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const data = ms => new Date(ms).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
const dataCurta = ms => new Date(ms).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
const kg = n => `${fmt(n)} kg`;
const duracao = ms => { const m = Math.floor(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}min` : `${m}min`; };
const tempo = ms => {
  const s = Math.floor(ms / 1000), m = Math.floor(s / 60);
  return s < 60 ? `${s}s` : m < 60 ? `${m}min${s % 60 ? ` ${s % 60}s` : ''}` : `${Math.floor(m / 60)}h ${m % 60}min`;
};
const p2 = n => String(n).padStart(2, '0');
const mmss = ms => { const s = Math.floor(ms / 1000); return `${p2(Math.floor(s / 60))}:${p2(s % 60)}`; };
const relogioTxt = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600); return h ? `${h}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}` : mmss(ms); };
const regressivo = ms => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${p2(s % 60)}`; };
const info = nome => infoExercicio(nome, estado.custom);
const alvo = () => editando === 'rotina' ? rascunho : estado.atual;
const DESCANSOS = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300];

const svg = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  halter: svg('<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>'),
  relogio: svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>'),
  grafico: svg('<path d="M4 4v16h16M8 15l4-5 3 3 5-6"/>'),
  mais: svg('<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>'),
  somar: svg('<path d="M12 5v14M5 12h14"/>'),
  prancheta: svg('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>'),
  voltar: svg('<path d="M15 5l-7 7 7 7"/>'),
  baixo: svg('<path d="M6 9l6 6 6-6"/>'),
  lixeira: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'),
  maca: svg('<path d="M12 8c-2-2-7-1.5-7 4 0 4 3 9 5 9 1 0 1.3-.6 2-.6s1 .6 2 .6c2 0 5-5 5-9 0-5.5-5-6-7-4zM12 8c0-2 1-4 3-5"/>'),
  lapis: svg('<path d="M4 20l1-4L16.5 4.5l3 3L8 19z"/>'),
  avancar: svg('<path d="M9 5l7 7-7 7"/>'),
  estrela: svg('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>'),
  alvo: svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>'),
  cardio: svg('<path d="M3 12h4l2-5 4 10 2-5h6"/>'),
  esteira: svg('<circle cx="13" cy="4" r="1.8"/><path d="M9 14l2-5 3 2 2-1M11 9l-3 1M12 13l2 3M3 18h14l3-4M5 21h12"/>'),
  corrida: svg('<circle cx="15" cy="4" r="1.8"/><path d="M6 20l3-5 3 1 1-5-3-1-3 3M13 11l2 3 3 1M10 15l-1-4"/>'),
  bicicleta: svg('<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l3-7h6l3 7M9 9l3 7h-6M13 6h3"/>'),
};
const ICONE_CARDIO = { Esteira: I.esteira, 'Corrida (rua)': I.corrida, Bicicleta: I.bicicleta };
const icoCardio = tipo => ICONE_CARDIO[tipo] || I.cardio;
const titulo = t => t.rotina || (!t.exercicios.length && t.cardio?.map(c => c.tipo).join(' + ')) || 'Treino livre';
const cardioHtml = t => t.cardio?.length ? `<h2>Cardio</h2>${t.cardio.map(c => `<div class="card cardio-item"><span class="ico">${icoCardio(c.tipo)}</span>
  <b>${esc(c.tipo)}</b><span>${tempo(c.fim - c.inicio)}</span></div>`).join('')}` : '';

// Círculo com a sigla do músculo no lugar de ilustração.
const sigla = m => { const p = m.split(' '); return p.length > 1 ? p.map(w => w[0]).join('').toUpperCase() : m.slice(0, 2); };
const icone = musculo => `<span class="ico" aria-hidden="true">${esc(sigla(musculo))}</span>`;
const cabecalhoEx = (nome, extra = '') => `<div class="ex-topo">${icone(info(nome).musculo)}<h3>${esc(nome)}</h3>${extra}</div>`;
const statsHtml = pares => pares.map(([rot, v, id]) => `<div><small>${rot}</small><b${id ? ` id="${id}" class="destaque"` : ''}>${v}</b></div>`).join('');
const opt = (v, atual) => `<option${v === atual ? ' selected' : ''}>${esc(v)}</option>`;
const opcao = (texto, acao, attrs = '', cls = '') => `<button class="opcao ${cls}" data-acao="${acao}" ${attrs}>${texto}</button>`;
const delta = (n, f) => n > 0 ? `<span class="sobe">▲ ${f(n)}</span>` : n < 0 ? `<span class="desce">▼ ${f(-n)}</span>` : '<span class="fraco">=</span>';

function bip() {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = 880; g.gain.value = 0.3;
  o.connect(g).connect(audio.destination);
  o.start(); o.stop(audio.currentTime + 0.5);
}
function destravarAudio() {
  audio ??= new (window.AudioContext || window.webkitAudioContext)(); // iOS só libera áudio após toque
  audio.resume();
}

// Aviso só dentro do app; sem notificação do sistema (pedido do usuário).
function notificar(texto) {
  const el = Object.assign(document.createElement('div'), { className: 'aviso', textContent: texto });
  el.setAttribute('role', 'status');
  document.getElementById('avisos').append(el);
  setTimeout(() => el.remove(), 4000);
}

function grafico(pontos, campo, vazio = 'Faça pelo menos 2 treinos para ver o gráfico.') {
  if (pontos.length < 2) return `<p class="vazio">${vazio}</p>`;
  const W = 320, H = 150, P = 20, PB = 34; // PB: margem de baixo para rótulos de mínimo e datas
  const vals = pontos.map(p => p[campo]), min = Math.min(...vals), max = Math.max(...vals);
  const x = i => P + i * (W - 2 * P) / (pontos.length - 1);
  const y = v => max === min ? H / 2 : H - PB - (v - min) / (max - min) * (H - PB - P);
  const linha = pontos.map((p, i) => `${x(i)},${y(p[campo])}`).join(' ');
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mínimo ${fmt(min)}, máximo ${fmt(max)}">
    <defs><linearGradient id="g-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--destaque)" stop-opacity=".35"/>
      <stop offset="1" stop-color="var(--destaque)" stop-opacity="0"/></linearGradient></defs>
    <polygon points="${x(0)},${H - PB} ${linha} ${x(pontos.length - 1)},${H - PB}" fill="url(#g-area)"/>
    <polyline class="traco" pathLength="1" points="${linha}" fill="none" stroke="var(--destaque)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pontos.map((p, i) => `<circle cx="${x(i)}" cy="${y(p[campo])}" r="3.5" fill="var(--bg)" stroke="var(--destaque)" stroke-width="2"/>`).join('')}
    <text x="${P}" y="12">${fmt(max)}</text>
    <text x="${P}" y="${H - PB + 14}">${fmt(min)}</text>
    <text x="${P}" y="${H - 2}">${dataCurta(pontos[0].data)}</text>
    <text x="${W - P}" y="${H - 2}" text-anchor="end">${dataCurta(pontos.at(-1).data)}</text>
  </svg>`;
}

const abas = atual => `<nav class="abas">${[['inicio', 'Treino', I.halter], ['historico', 'Histórico', I.relogio], ['progresso', 'Progresso', I.grafico], ['dieta', 'Dieta', I.maca]]
  .map(([t, txt, ic]) => `<button class="${t === atual ? 'ativo' : ''}" data-acao="aba" data-t="${t}"${t === atual ? ' aria-current="page"' : ''}>${ic}<span>${txt}</span></button>`).join('')}</nav>`;

function tabelaSimples(series) {
  const rot = rotulos(series);
  return `<table class="simples"><thead><tr><th>SÉRIE</th><th>KG</th><th>REPS</th></tr></thead><tbody>
    ${series.map((s, i) => `<tr><td class="tipo-${esc(s.tipo)}">${rot[i]}</td><td>${esc(s.kg) || '-'}</td><td>${esc(s.reps) || '-'}</td></tr>`).join('')}
  </tbody></table>`;
}

// 1RM estimado do exercício no treino ativo: recorde salvo contra a melhor série marcada hoje.
function texto1RM(ex) {
  const antes = estado.recordes[ex.nome]?.melhor1RM || 0, hoje = marcas(ex)?.melhor1RM || 0;
  if (!antes && !hoje) return '';
  const extra = !antes || !hoje ? '' : hoje > antes ? ` <span class="sobe">▲ antes ${kg(antes)}</span>` : ` · hoje ${kg(hoje)}`;
  return `1RM estimado: <b>${kg(Math.max(antes, hoje))}</b>${extra}`;
}

// Bloco editável: rotina (SÉRIE | KG | REPS) ou treino ativo (+ ANTERIOR e ✓).
const antes = ex => parearAnteriores(ex.series, seriesAnteriores(estado.treinos, ex.nome));
// Exercício sem séries definidas: as mesmas da última vez, ou 3 em branco.
function seriesIniciais(nome) {
  const ant = seriesAnteriores(estado.treinos, nome);
  return ant.length ? ant.map(s => novaSerie(s.tipo)) : [novaSerie(), novaSerie(), novaSerie()];
}
function blocoEx(ex, ei, ativo) {
  const ant = ativo ? antes(ex) : [];
  const rot = rotulos(ex.series);
  const linhas = ex.series.map((s, si) => {
    const p = ant[si], d = `data-ei="${ei}" data-si="${si}"`;
    return `<tr class="${s.feita && ativo ? 'feita' : ''}">
      <td><button class="serie tipo-${esc(s.tipo)}" data-acao="menu-serie" ${d} aria-label="Tipo da série">${rot[si]}</button></td>
      ${ativo ? `<td>${p ? `<button class="ant" data-acao="copiar-ant" ${d}>${num(p.kg) ? `${fmt(num(p.kg))}kg x ` : ''}${esc(p.reps)}${num(p.kg) ? '' : ' reps'}</button>` : '<span class="ant">-</span>'}</td>` : ''}
      <td><input inputmode="decimal" ${d} data-campo="kg" value="${esc(s.kg)}" placeholder="${p ? esc(p.kg) : '-'}" aria-label="kg"></td>
      <td><input inputmode="numeric" ${d} data-campo="reps" value="${esc(s.reps)}" placeholder="${p ? esc(p.reps) : '-'}" aria-label="Repetições"></td>
      ${ativo ? `<td><button class="check" data-acao="feita" ${d} aria-label="Série feita">✓</button></td>` : ''}
    </tr>`;
  }).join('');
  return `<section class="ex">
    ${cabecalhoEx(ex.nome, `<button class="mais" data-acao="menu-ex" data-ei="${ei}" aria-label="Opções do exercício">${I.mais}</button>`)}
    ${ativo ? `<p class="rm" id="rm-${ei}">${texto1RM(ex)}</p>` : ''}
    <div class="chips">
      <select class="chip" data-ei="${ei}" data-campo-ex="descanso" aria-label="Descanso">${DESCANSOS.map(v =>
        `<option value="${v}"${v === (ex.descanso || 0) ? ' selected' : ''}>Descanso: ${v ? tempo(v * 1000) : 'padrão'}</option>`).join('')}</select>
      ${ex.nota == null ? `<button class="chip" data-acao="nota" data-ei="${ei}">Nota</button>` : ''}
    </div>
    ${ex.nota != null ? `<textarea class="nota" data-ei="${ei}" data-campo-ex="nota" rows="2" placeholder="Nota">${esc(ex.nota)}</textarea>` : ''}
    <table><thead><tr><th>SÉRIE</th>${ativo ? '<th>ANTERIOR</th>' : ''}<th>KG</th><th>REPS</th>${ativo ? '<th>✓</th>' : ''}</tr></thead>
    <tbody>${linhas}</tbody></table>
    <button class="secundario" data-acao="add-serie" data-ei="${ei}">+ Adicionar série</button>
  </section>`;
}

function statsTreino(a) {
  const r = resumo(a), faltam = a.exercicios.filter(e => !e.series.length || e.series.some(s => !s.feita)).length;
  return statsHtml([['Duração', tempo(Date.now() - a.inicio), 'cronometro'], ['Volume', kg(r.volume)], ['Séries', r.series],
    ['Faltam', `${faltam} exercício${faltam === 1 ? '' : 's'}`]]);
}
const statsFinal = t => { const r = resumo(t); return `<div class="stats">${statsHtml([['Duração', duracao(r.duracao)], ['Volume', kg(r.volume)], ['Séries', r.series], ['Recordes', +t.nRecordes || 0]])}</div>`; };

// Barra proporcional ao grupo mais treinado; o texto mostra % do total.
const barras = lista => lista.map(m => `<div class="barra-m"><span>${esc(m.musculo)}</span>
  <div class="trilho"><i style="width:${Math.round(m.series / lista[0].series * 100)}%"></i></div><b>${m.pct}%</b></div>`).join('')
  || '<p class="vazio">Sem séries válidas.</p>';

function textoSemana(s) {
  const ds = s.atual.series - s.passada.series, dv = s.atual.volume - s.passada.volume;
  return ds > 0 ? `Semana: +${ds} série${ds === 1 ? "" : "s"} vs semana passada` : `Semana: +${fmt(dv)} kg de volume vs semana passada`;
}

function folhaRelogio() {
  const t = relog.modo === 'timer';
  return `<p class="folha-titulo">Relógio</p>
    <div class="segmentos largo">${[['timer', 'Timer'], ['cron', 'Cronômetro']].map(([m, txt]) =>
      `<button class="${relog.modo === m ? 'ativo' : ''}" data-acao="relogio-modo" data-m="${m}" data-manter>${txt}</button>`).join('')}</div>
    <div class="circulo"><b id="${t ? 'relogio-valor' : 'cron-valor'}">${mmss(t ? relog.dur * 1000 : cron.acum + (cron.inicio ? Date.now() - cron.inicio : 0))}</b></div>
    ${t ? `<div class="ajuste"><button class="link destaque" data-acao="relogio-ajuste" data-d="-15" data-manter>−15s</button>
        <button class="link destaque" data-acao="relogio-ajuste" data-d="15" data-manter>+15s</button></div>
        <button class="primario" data-acao="relogio-iniciar">Iniciar</button>`
      : `<div class="linha"><button class="primario" data-acao="cron-alternar" data-manter>${cron.inicio ? 'Pausar' : 'Iniciar'}</button>
        <button class="secundario" data-acao="cron-zerar" data-manter>Zerar</button></div>`}`;
}

function listaExercicios() {
  const p = picker, t = norm(p.busca);
  const passa = e => (!p.eq || e.equipamento === p.eq) && (!p.mu || e.musculo === p.mu) && norm(e.nome).includes(t);
  const linha = e => `<button class="item-ex${p.sel.includes(e.nome) ? ' sel' : ''}" data-acao="marcar-ex" data-nome="${esc(e.nome)}">
    ${icone(e.musculo)}<span><b>${esc(e.nome)}</b><small>${esc(e.musculo)}</small></span></button>`;
  const lista = [...EXERCICIOS, ...estado.custom].filter(passa).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  const rec = !t && !p.eq && !p.mu ? recentes(estado.treinos).slice(0, 8).map(info) : [];
  return (rec.length ? `<h2>Exercícios recentes</h2>${rec.map(linha).join('')}<h2>Todos os exercícios</h2>` : '')
    + (lista.map(linha).join('') || '<p class="vazio">Nenhum exercício encontrado. Toque em Criar.</p>');
}
const textoSel = () => `Adicionar ${picker.sel.length} exercício${picker.sel.length === 1 ? '' : 's'}`;
const rotinaValida = () => !!(rascunho.nome.trim() && rascunho.exercicios.length);

function recordesHtml(r) {
  const itens = r.maxKg
    ? [['Maior carga', kg(r.maxKg)], ['Melhor 1RM (est.)', kg(r.melhor1RM)], ['Melhor série', kg(r.melhorVolumeSerie)], ['Melhor volume no treino', kg(r.melhorVolumeTreino)]]
    : [['Mais reps numa série', +r.maxReps || 0], ['Mais reps no treino', +r.repsTreino || 0]];
  const porKg = Object.entries(r.repsPorKg).filter(([k]) => +k).sort((a, b) => b[0] - a[0]);
  return `<div class="stats rec">${statsHtml(itens)}</div>
    ${porKg.length ? `<h2>Mais repetições por carga</h2><table class="simples"><thead><tr><th>KG</th><th>REPS</th></tr></thead>
      <tbody>${porKg.map(([k, n]) => `<tr><td>${fmt(k)}</td><td>${+n}</td></tr>`).join('')}</tbody></table>` : ''}`;
}

const cardioSemana = min => `<div class="cardio-semana"><p><b>${fmt(min)} min</b> de cardio <span class="fraco">/ mínimo ${CARDIO_MIN} (OMS)</span></p>
    <div class="trilho"><i style="width:${Math.min(100, min / CARDIO_MIN * 100)}%"></i></div></div>`;
// Séries da semana por músculo principal (secundário soma 0,5 só com "Contar séries residuais" ligado). O vermelho é relativo ao músculo mais treinado da semana.
function musculosSemana(ini) {
  const exercicios = estado.treinos.filter(t => inicioSemana(t.inicio) === ini).flatMap(t => t.exercicios);
  const n = Object.fromEntries(divisaoMuscular({ exercicios }, info, estado.residuais).map(m => [m.musculo, m.series]));
  const max = Math.max(...GRUPOS.flatMap(([, ms]) => ms.map(([, m]) => n[m] || 0)));
  const cor = m => n[m] ? .2 + .8 * n[m] / max : 0;
  const sexo = estado.boneco === 'F' ? 'F' : 'M';
  return `<h2 class="secao">Séries por grupamento</h2>${corpoSvg(cor, sexo)}
    <div class="grupos">${GRUPOS.map(([titulo, ms]) => `<section><h2>${titulo}</h2>${ms.filter(([, m, seTreinado]) => n[m] || !seTreinado).map(([rot, m]) =>
      `<p class="${n[m] ? '' : 'fraco'}"><i style="--c:${cor(m).toFixed(2)}"></i>${rot}<b>${fmt(n[m] || 0)}</b></p>`).join('')}</section>`).join('')}</div>
    <div class="opcoes-boneco"><button class="bloco" data-acao="residuais" role="switch" aria-checked="${!!estado.residuais}">Contar séries residuais<span class="chave"></span></button>
      <div class="segmentos largo" role="group" aria-label="Boneco">${[['M', 'Masculino'], ['F', 'Feminino']].map(([v, t]) =>
        `<button class="${sexo === v ? 'ativo' : ''}" data-acao="boneco" data-v="${v}" aria-pressed="${sexo === v}">${t}</button>`).join('')}</div></div>`;
}
const semanaDe = ini => porSemana(estado.treinos).find(s => s.data === ini) || semanaVazia(ini);
function relatorioSemana(ini) {
  const s = semanaDe(ini), hoje = inicioSemana(Date.now());
  const nome = ini === hoje ? 'Esta semana' : ini === inicioSemana(hoje - 1) ? 'Semana passada' : 'Semana';
  return `<h2 class="secao">Relatório da semana</h2>
    <div class="dia-nav"><button class="icone" data-acao="semana" data-d="-1" aria-label="Semana anterior"${ini <= Date.now() - RETENCAO_DIAS * DIA ? ' disabled' : ''}>${I.voltar}</button>
      <span class="semana-nome"><b>${nome}</b><small class="fraco">${dataCurta(ini)} a ${dataCurta(ini + 6.5 * DIA)}</small></span>
      <button class="icone" data-acao="semana" data-d="1" aria-label="Próxima semana"${ini >= hoje ? ' disabled' : ''}>${I.avancar}</button></div>
    <div class="stats">${statsHtml([['Treinos', s.treinos], ['Tempo total', duracao(s.duracao)], ['Séries', s.series], ['Volume', kg(s.volume)]])}</div>
    ${cardioSemana(s.cardio)}
    ${musculosSemana(ini)}`;
}

// --- Dieta ---
const achaAlimento = nome => estado.dieta.alimentos.find(a => a.nome === nome) || ALIMENTOS.find(a => a.nome === nome);
const nomeDia = k => { const h = chaveDia(Date.now()); return k === h ? 'Hoje' : k === somaDia(h, -1) ? 'Ontem' : data(msDia(k)); };
function anelKcal(consumido, meta) {
  const resta = Math.round(meta - consumido);
  return `<div class="kcal"><svg viewBox="0 0 120 120" aria-hidden="true">
      <defs><linearGradient id="g-kcal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b7bff"/><stop offset="1" stop-color="#8b5cff"/></linearGradient></defs>
      <circle class="trilha" cx="60" cy="60" r="52"/>
      <circle class="traco anel${resta < 0 ? ' acima' : ''}" cx="60" cy="60" r="52" pathLength="1" style="stroke-dashoffset:${1 - Math.min(1, consumido / meta)}"/></svg>
    <div><b>${fmt(Math.abs(resta))}</b><small>${resta < 0 ? 'kcal acima da meta' : 'kcal restantes'}</small></div></div>
    <p class="kcal-meta">Meta ${fmt(meta)} · Consumido ${fmt(Math.round(consumido))} kcal</p>`;
}
const macro = (rot, v, meta) => `<div class="macro"><span>${rot}</span><b>${Math.round(v)}<small> / ${fmt(meta)} g</small></b>
  <div class="trilho"><i style="width:${meta ? Math.min(100, v / meta * 100) : 0}%"></i></div></div>`;
function listaAlimentos() {
  const palavras = norm(busca.texto).split(/\s+/).filter(Boolean), favs = estado.dieta.favoritos;
  const todos = abaAlimento === 'favoritos' ? favs.map(achaAlimento).filter(Boolean) : [...estado.dieta.alimentos, ...ALIMENTOS];
  const linha = a => { const f = favs.includes(a.nome); return `<div class="linha-al"><button class="item-ex" data-acao="escolher-alimento" data-nome="${esc(a.nome)}"><span><b>${esc(a.nome)}</b>
    <small>${fmt(a.kcal)} kcal · P ${fmt(a.p)} · C ${fmt(a.c)} · G ${fmt(a.g)} em 100 g</small></span></button>
    <button class="mais estrela${f ? ' on' : ''}" data-acao="favoritar" data-nome="${esc(a.nome)}" aria-pressed="${f}" aria-label="${f ? 'Tirar dos favoritos' : 'Favoritar'}">${I.estrela}</button></div>`; };
  if (abaAlimento === 'favoritos' && !todos.length) return '<p class="vazio">Nenhum favorito ainda. Toque na estrela de um alimento em Todos.</p>';
  if (palavras.length) {
    const achados = todos.filter(a => { const n = norm(a.nome); return palavras.every(w => n.includes(w)); })
      .sort((a, b) => norm(b.nome).startsWith(palavras[0]) - norm(a.nome).startsWith(palavras[0]));
    return achados.map(linha).join('') || '<p class="vazio">Nada encontrado. Toque em Criar.</p>';
  }
  if (abaAlimento === 'favoritos') return todos.map(linha).join(''); // na ordem em que foram favoritados
  const rec = recentesAlimentos(estado.dieta.dias).slice(0, 12).map(achaAlimento).filter(Boolean);
  return (rec.length ? `<h2>Recentes</h2>${rec.map(linha).join('')}<h2>Todos os alimentos</h2>` : '')
    + [...todos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(linha).join('');
}
const previaItem = () => { const n = nutrientes(itemEd); return statsHtml([['Calorias', Math.round(n.kcal)], ['Proteína', `${fmt(n.p)} g`], ['Carbo', `${fmt(n.c)} g`], ['Gordura', `${fmt(n.g)} g`]]); };
function folhaItem() {
  const x = itemEd, a = achaAlimento(x.nome), rapido = g => `<button class="chip" data-acao="gramas-rapido" data-g="${g.g}" data-manter>${esc(g.nome)}</button>`;
  return `<p class="folha-titulo">${esc(x.nome)} · ${esc(REFEICOES[x.r])}</p>
    <label class="rotulo">Quantidade (g)<input id="gramas" class="campo" inputmode="decimal" value="${esc(x.gramas)}" autocomplete="off"></label>
    <div class="chips">${[...(a?.porcao ? [{ nome: `${a.porcao.nome} (${fmt(a.porcao.g)} g)`, g: a.porcao.g }] : []), { nome: '100 g', g: 100 }, { nome: '200 g', g: 200 }].map(rapido).join('')}</div>
    <div class="stats" id="previa">${previaItem()}</div>
    <button class="primario" data-acao="salvar-item" data-manter>${x.i == null ? 'Adicionar' : 'Salvar'}</button>
    ${x.i != null ? opcao('Remover', 'remover-item', '', 'perigo') : ''}`;
}
// Metas a partir do perfil em edição; { erro } se faltar dado ou estiver fora da faixa.
function calculoMetas(p) {
  try {
    return calcularMetas({ sexo: p.sexo, idade: num(p.idade), peso: num(p.peso), altura: num(p.altura),
      gordura: String(p.gordura ?? '').trim() ? num(p.gordura) : undefined, atividade: p.atividade, objetivo: p.objetivo });
  } catch (e) { return { erro: e.message }; }
}
const calculoHtml = r => r.erro ? `<p class="fraco pequeno">Para calcular: ${esc(r.erro)}.</p>`
  : `<div class="stats tres">${statsHtml([['TMB', `${fmt(r.tmb)} kcal`], ['Gasto diário', `${fmt(r.gasto)} kcal`], ['Meta', `${fmt(r.kcal)} kcal`]])}</div>`;
const notaMetas = p => `TMB por Mifflin-St Jeor (Katch-McArdle se informar a gordura). Proteína ${fmt(OBJETIVOS.find(o => o.id === p.objetivo)?.proteina ?? 1.8)} g/kg, gordura 25% das calorias, carboidrato no restante. ${AVISO} Ajuste depois de 2 a 3 semanas olhando o peso real.`;
// Metas guardam gramas; a tela mostra P/C/G na unidade escolhida (gramas, g/kg ou % das calorias).
const MODOS_MACRO = [['g', 'Gramas', 'g'], ['gkg', 'g/kg', 'g/kg'], ['pct', '% kcal', '%']];
const ctxMacro = () => ({ kcal: num(perfilEd.metas.kcal), peso: num(perfilEd.peso) });
function exibeMacro(k) {
  const v = perfilEd.metas[k];
  if (v === '' || v == null) return '';
  const x = deGramas(num(v), k, perfilEd.modo, ctxMacro());
  return perfilEd.modo === 'gkg' ? fmt(Math.round(x * 10) / 10) : Math.round(x);
}
function somaMacros() {
  const m = perfilEd.metas, kcal = num(m.kcal), soma = Math.round(['p', 'c', 'g'].reduce((t, k) => t + num(m[k]) * KCAL_G[k], 0));
  if (!kcal || !soma) return '';
  const pct = Math.round(soma / kcal * 100);
  return `Macros somam ${fmt(soma)} kcal (${pct}% da meta). Em gramas: P ${fmt(Math.round(num(m.p)))} · C ${fmt(Math.round(num(m.c)))} · G ${fmt(Math.round(num(m.g)))}.`;
}
const atualizaMacros = (pular) => {
  for (const k of ['p', 'c', 'g']) { const i = app.querySelector(`[data-meta="${k}"]`); if (i && k !== pular) i.value = exibeMacro(k); }
  const s = document.getElementById('soma-macros'); if (s) s.textContent = somaMacros();
};
const campoNum = (attr, k, rot, un, v) => `<label class="rotulo">${rot}<span class="com-un"><input class="campo" inputmode="decimal" ${attr}="${k}" value="${esc(v)}" autocomplete="off"><small>${un}</small></span></label>`;

const DIAS = [[1, 'Seg'], [2, 'Ter'], [3, 'Qua'], [4, 'Qui'], [5, 'Sex'], [6, 'Sáb'], [0, 'Dom']];
const diasHtml = r => r.dias?.length ? `<small class="destaque">${DIAS.filter(([d]) => r.dias.includes(d)).map(([, n]) => n).join(' · ')}</small>` : '';
const cartaoRotina = (r, i) => `
      <div class="card rotina" style="--i:${i}">
        <button class="corpo" data-acao="ver" data-i="${i}"><b>${esc(r.nome)}</b>${diasHtml(r)}
          <span>${r.exercicios.map(e => esc(e.nome)).join(', ')}</span></button>
        <button class="mais" data-acao="menu-rotina" data-i="${i}" aria-label="Opções da rotina">${I.mais}</button>
        <button class="primario" data-acao="usar-rotina" data-i="${i}">Começar rotina</button>
      </div>`;
// Só aparece depois que alguma rotina tem dia marcado.
function rotinaDeHoje() {
  if (!estado.rotinas.some(r => r.dias?.length)) return '';
  const agora = new Date(), hoje = estado.rotinas.map((r, i) => r.dias?.includes(agora.getDay()) ? cartaoRotina(r, i) : '').join('');
  return `<h2 class="secao">Rotina de hoje <small class="fraco">${agora.toLocaleDateString('pt-BR', { weekday: 'long' })}</small></h2>
    ${hoje || '<p class="vazio">Nenhuma rotina marcada para hoje.</p>'}`;
}

const telas = {
  inicio() {
    const a = estado.atual;
    const cards = estado.rotinas.map(cartaoRotina).join('');
    return `
      <header class="topo-grande"><div class="marca"><span class="logo">${I.halter}</span>GDT<small>Gym Diary Tracker</small></div><h1>Treino</h1></header>
      ${a ? `<button class="andamento" data-acao="continuar"><span>Treino em andamento · <b id="cronometro">${tempo(Date.now() - a.inicio)}</b></span>
        <span class="destaque">Retomar ›</span></button>` : ''}
      ${rotinaDeHoje()}
      <button class="bloco" data-acao="iniciar">${I.somar} Iniciar treino vazio</button>
      <button class="bloco" data-acao="cardio">${I.cardio} ${estado.cardio ? 'Cardio em andamento' : 'Iniciar cardio'}</button>
      <h2 class="secao">Rotinas</h2>
      <button class="bloco" data-acao="nova-rotina">${I.prancheta} Nova rotina</button>
      <h2>Minhas rotinas (${estado.rotinas.length})</h2>
      ${cards || '<p class="vazio">Nenhuma rotina ainda.</p>'}
      ${abas('inicio')}`;
  },

  ver() {
    const r = estado.rotinas[tela.i], campo = tela.campo || 'volume';
    const feitos = estado.treinos.filter(t => t.rotina === r.nome);
    const pontos = feitos.map(t => { const x = resumo(t); return { data: t.inicio, volume: x.volume, reps: x.reps, duracao: Math.round(x.duracao / 60000) }; });
    const un = { volume: ' kg', reps: ' reps', duracao: ' min' }[campo], ult = pontos.at(-1);
    return `
      <header><button class="icone" data-acao="aba" data-t="inicio" aria-label="Voltar">${I.voltar}</button><h1>Rotina</h1>
        <button class="icone" data-acao="menu-rotina" data-i="${tela.i}" aria-label="Opções da rotina">${I.mais}</button></header>
      <h1 class="grande">${esc(r.nome)}</h1>
      <button class="primario" data-acao="usar-rotina" data-i="${tela.i}">Iniciar rotina</button>
      <p class="valor">${ult ? `<b>${fmt(ult[campo])}${un}</b><span class="destaque">${dataCurta(ult.data)}</span>` : ''}<span class="fraco">Últimos 6 meses</span></p>
      ${grafico(pontos, campo, 'Faça esta rotina pelo menos 2 vezes para ver o gráfico.')}
      <div class="segmentos">${[['volume', 'Volume'], ['reps', 'Repetições'], ['duracao', 'Duração']].map(([c, t]) =>
        `<button class="${c === campo ? 'ativo' : ''}" data-acao="grafico-campo" data-c="${c}">${t}</button>`).join('')}</div>
      <div class="titulo-linha"><h2>Exercícios</h2><button class="link destaque" data-acao="editar-rotina" data-i="${tela.i}">Editar rotina</button></div>
      ${r.exercicios.map(ex => `<section class="ex">${cabecalhoEx(ex.nome)}
        ${tabelaSimples(exercicioAnterior(estado.treinos, ex.nome)?.series || ex.series)}</section>`).join('')}`;
  },

  rotina() {
    const r = rascunho;
    return `
      <header><button class="link destaque" data-acao="cancelar-rotina">Cancelar</button><h1>${r.i == null ? 'Criar rotina' : 'Editar rotina'}</h1>
        <button class="pill" id="salvar-rotina" data-acao="salvar-rotina"${rotinaValida() ? '' : ' disabled'}>Salvar</button></header>
      <input id="nome-rotina" class="titulo-campo" placeholder="Título da rotina" value="${esc(r.nome)}" autocomplete="off">
      <h2>Dias da semana</h2>
      <div class="segmentos dias">${DIAS.map(([d, n]) => { const on = !!r.dias?.includes(d);
        return `<button class="${on ? 'ativo' : ''}" data-acao="dia-rotina" data-d="${d}" aria-pressed="${on}">${n}</button>`; }).join('')}</div>
      ${r.exercicios.map((ex, ei) => blocoEx(ex, ei, false)).join('')
        || `<div class="vazio-grande">${I.halter}<p>Comece adicionando um exercício à sua rotina.</p></div>`}
      <button class="primario" data-acao="escolher">+ Adicionar exercício</button>
      ${r.i != null ? '<button class="link perigo centro" data-acao="apagar-rotina">Apagar rotina</button>' : ''}`;
  },

  escolher() {
    const p = picker;
    return `
      <header><button class="link destaque" data-acao="fechar-picker">Cancelar</button>
        <h1>${p.troca != null ? 'Substituir exercício' : 'Adicionar exercício'}</h1>
        <button class="link destaque" data-acao="criar-ex">Criar</button></header>
      <input id="busca" class="campo" type="search" placeholder="Buscar exercício" value="${esc(p.busca)}" autocomplete="off">
      <div class="filtros">
        <select id="f-eq" class="chip" aria-label="Equipamento"><option value="">Todos os equipamentos</option>${EQUIPAMENTOS.map(o => opt(o, p.eq)).join('')}</select>
        <select id="f-mu" class="chip" aria-label="Músculo"><option value="">Todos os músculos</option>${MUSCULOS.map(o => opt(o, p.mu)).join('')}</select>
      </div>
      <div id="lista">${listaExercicios()}</div>
      <button id="add-sel" class="primario flutuante" data-acao="add-sel"${p.sel.length ? '' : ' hidden'}>${textoSel()}</button>`;
  },

  'criar-ex'() {
    return `
      <header><button class="link destaque" data-acao="voltar-picker">Cancelar</button><h1>Criar exercício</h1>
        <button class="link destaque" data-acao="salvar-ex">Salvar</button></header>
      <label class="rotulo">Nome<input id="ex-nome" class="campo" value="${esc(picker.busca)}" autocomplete="off"></label>
      <label class="rotulo">Equipamento<select id="ex-eq" class="campo">${EQUIPAMENTOS.map(o => opt(o, picker.eq || 'Outro')).join('')}</select></label>
      <label class="rotulo">Músculo principal<select id="ex-mu" class="campo">${MUSCULOS.map(o => opt(o, picker.mu || 'Outro')).join('')}</select></label>`;
  },

  treino() {
    const a = estado.atual, resta = (a.descansoFim || 0) - Date.now();
    return `
      <header><button class="icone" data-acao="minimizar" aria-label="Minimizar treino">${I.baixo}</button>
        <h1><button class="nome-treino" data-acao="renomear" aria-label="Trocar o nome"><span>${esc(a.rotina || 'Treino')}</span>${I.lapis}</button></h1>
        <span class="acoes"><button class="icone" data-acao="relogio" aria-label="Timer e cronômetro">${I.relogio}</button>
          <button class="pill" data-acao="concluir">Concluir</button></span></header>
      <div class="stats" id="stats">${statsTreino(a)}</div>
      ${a.exercicios.map((ex, ei) => blocoEx(ex, ei, true)).join('') || '<p class="vazio">Adicione um exercício para começar.</p>'}
      <button class="primario" data-acao="escolher">+ Adicionar exercício</button>
      <button class="secundario com-icone" data-acao="cardio">${I.cardio} ${estado.cardio ? 'Cardio em andamento' : 'Iniciar cardio'}</button>
      <button class="link perigo centro" data-acao="descartar">Descartar treino</button>
      ${resta > 0 ? `<div id="descanso">
        <span>Descanso <b id="descanso-tempo">${regressivo(resta)}</b></span>
        <button data-acao="descanso" data-d="-15">−15s</button>
        <button data-acao="descanso" data-d="15">+15s</button>
        <button data-acao="descanso" data-d="0">Pular</button>
      </div>` : ''}`;
  },

  resumo() {
    const { t, eventos, evol, ant, semana } = tela, li = s => `<li>${esc(s)}</li>`;
    const subiu = semana.passada.series > 0 && (semana.atual.series > semana.passada.series || semana.atual.volume > semana.passada.volume);
    const evoluiu = [...eventos.map(e => `🏆 ${textoRecorde(e)}`), ...evol.melhorou.map(e => `▲ ${e.nome}: ${e.texto}`), ...(subiu ? [textoSemana(semana)] : [])];
    const r = resumo(t), c = ant && resumo(ant);
    const linha = (rot, a, b, f) => `<tr><td>${rot}</td><td>${f(a)}</td><td>${delta(a - b, f)}</td></tr>`;
    return `
      <header><span></span><h1>Treino concluído</h1><button class="link destaque" data-acao="aba" data-t="inicio">OK</button></header>
      <h1 class="grande">${esc(titulo(t))}</h1><p class="fraco">${data(t.inicio)}</p>
      ${statsFinal(t)}
      ${cardioHtml(t)}
      <h2>O que você evoluiu</h2>
      <ul class="lista">${evoluiu.map(li).join('') || '<li class="fraco">Nenhuma evolução desta vez.</li>'}</ul>
      ${evol.semEvolucao.length ? `<h2>Sem evolução</h2><ul class="lista">${evol.semEvolucao.map(e => li(`${e.nome}: ${e.texto}`)).join('')}</ul>` : ''}
      ${c ? `<h2>Comparado com ${data(ant.inicio)}</h2><table class="comp"><tbody>
        ${linha('Volume', r.volume, c.volume, kg)}${linha('Repetições', r.reps, c.reps, fmt)}${linha('Duração', r.duracao, c.duracao, duracao)}
      </tbody></table>` : ''}
      <h2>Semana</h2>
      <table class="comp"><tbody>
        <tr><td>Esta semana</td><td>${semana.atual.series} série${semana.atual.series === 1 ? "" : "s"}</td><td>${kg(semana.atual.volume)}</td></tr>
        <tr><td>Semana passada</td><td>${semana.passada.series} série${semana.passada.series === 1 ? "" : "s"}</td><td>${kg(semana.passada.volume)}</td></tr>
      </tbody></table>
      ${cardioSemana(semanaDe(inicioSemana(Date.now())).cardio)}
      <h2>Grupos musculares</h2>${barras(divisaoMuscular(t, info, estado.residuais))}
      <button class="primario" data-acao="aba" data-t="inicio">Concluir</button>`;
  },

  historico() {
    const lista = estado.treinos.map((t, i) => {
      const r = resumo(t);
      return `<button class="card" data-acao="abrir" data-i="${i}"><b>${esc(titulo(t))}</b>
        <span>${data(t.inicio)}${t.exercicios.length ? ` · ${duracao(r.duracao)} · ${kg(r.volume)}` : ''}${t.cardio?.length ? ` · cardio ${tempo(tempoCardio(t))}` : ''}${t.nRecordes ? ` · 🏆 ${+t.nRecordes}` : ''}</span></button>`;
    }).reverse().join('');
    return `
      <header class="topo-grande"><h1>Histórico</h1></header>
      <p class="fraco">Últimos 6 meses. Treinos mais antigos são apagados; os recordes ficam guardados.</p>
      ${lista || '<p class="vazio">Nenhum treino ainda.</p>'}
      <h2>Backup</h2>
      <div class="linha">
        <button class="secundario" data-acao="exportar">Exportar backup</button>
        <button class="secundario" data-acao="importar">Importar backup</button>
        <input id="arquivo" type="file" accept="application/json,.json" hidden>
      </div>
      ${abas('historico')}`;
  },

  detalhe() {
    const t = estado.treinos[tela.i];
    return `
      <header><button class="icone" data-acao="aba" data-t="historico" aria-label="Voltar">${I.voltar}</button><h1>${data(t.inicio)}</h1>
        <button class="link perigo" data-acao="apagar">Apagar</button></header>
      <h1 class="grande">${esc(titulo(t))}</h1>
      ${statsFinal(t)}
      ${t.exercicios.length ? `<button class="secundario com-icone tornar" data-acao="tornar-rotina">${I.prancheta} Tornar rotina</button>` : ''}
      ${cardioHtml(t)}
      ${t.exercicios.map(ex => `<section class="ex">${cabecalhoEx(ex.nome)}${ex.nota ? `<p class="fraco">${esc(ex.nota)}</p>` : ''}
        ${tabelaSimples(ex.series)}</section>`).join('')}
      <h2>Grupos musculares</h2>${barras(divisaoMuscular(t, info, estado.residuais))}`;
  },

  dieta() {
    const d = estado.dieta, itens = d.dias[dia] || [], t = totais(itens), m = d.metas, hoje = chaveDia(Date.now());
    return `
      <header class="topo-grande"><h1>Dieta</h1></header>
      <div class="dia-nav"><button class="icone" data-acao="dia" data-d="-1" aria-label="Dia anterior"${somaDia(dia, -1) < chaveDia(Date.now() - RETENCAO_DIAS * DIA) ? ' disabled' : ''}>${I.voltar}</button><b>${nomeDia(dia)}</b>
        <button class="icone" data-acao="dia" data-d="1" aria-label="Próximo dia"${dia >= hoje ? ' disabled' : ''}>${I.avancar}</button></div>
      ${m ? `${anelKcal(t.kcal, m.kcal)}<div class="macros">${macro('Proteína', t.p, m.p)}${macro('Carboidrato', t.c, m.c)}${macro('Gordura', t.g, m.g)}</div>`
        : `<button class="bloco" data-acao="metas">${I.alvo} Definir metas (TMB e macros)</button>
           <p class="fraco pequeno">Total do dia: ${fmt(Math.round(t.kcal))} kcal · P ${fmt(t.p)} g · C ${fmt(t.c)} g · G ${fmt(t.g)} g</p>`}
      ${REFEICOES.map((nome, r) => {
        const its = itens.map((x, i) => [x, i]).filter(([x]) => x.r === r);
        return `<section class="refeicao"><div class="titulo-linha"><h2>${nome}</h2><span class="fraco">${fmt(Math.round(totais(its.map(([x]) => x)).kcal))} kcal</span></div>
          ${its.map(([x, i]) => { const n = nutrientes(x); return `<button class="item-dieta" data-acao="editar-item" data-i="${i}"><span><b>${esc(x.nome)}</b>
            <small>${fmt(x.gramas)} g · P ${fmt(n.p)} · C ${fmt(n.c)} · G ${fmt(n.g)}</small></span><b>${fmt(Math.round(n.kcal))}</b></button>`; }).join('')}
          <button class="link destaque" data-acao="add-alimento" data-r="${r}">+ Adicionar alimento</button></section>`;
      }).join('')}
      ${m ? `<button class="secundario com-icone" data-acao="metas">${I.alvo} Editar metas</button>` : ''}
      ${abas('dieta')}`;
  },

  metas() {
    const p = perfilEd, sel = (k, lista) => `<select class="campo" data-perfil="${k}">${lista.map(o => `<option value="${o.id}"${o.id === p[k] ? ' selected' : ''}>${esc(o.nome)}${o.descricao ? `: ${esc(o.descricao)}` : ''}</option>`).join('')}</select>`;
    return `
      <header><button class="link destaque" data-acao="aba" data-t="dieta">Cancelar</button><h1>Metas</h1>
        <button class="pill" data-acao="salvar-metas">Salvar</button></header>
      <div class="segmentos largo">${[['M', 'Homem'], ['F', 'Mulher']].map(([v, t]) =>
        `<button class="${p.sexo === v ? 'ativo' : ''}" data-acao="sexo" data-v="${v}">${t}</button>`).join('')}</div>
      <div class="grade">${campoNum('data-perfil', 'idade', 'Idade', 'anos', p.idade)}${campoNum('data-perfil', 'peso', 'Peso', 'kg', p.peso)}
        ${campoNum('data-perfil', 'altura', 'Altura', 'cm', p.altura)}${campoNum('data-perfil', 'gordura', 'Gordura (opcional)', '%', p.gordura)}</div>
      <label class="rotulo">Nível de atividade${sel('atividade', ATIVIDADES)}</label>
      <label class="rotulo">Objetivo${sel('objetivo', OBJETIVOS)}</label>
      <div id="calculo">${calculoHtml(calculoMetas(p))}</div>
      <h2>Metas diárias (pode ajustar)</h2>
      ${campoNum('data-meta', 'kcal', 'Calorias', 'kcal', p.metas.kcal)}
      <div class="segmentos largo" role="group" aria-label="Unidade das macros">${MODOS_MACRO.map(([v, t]) =>
        `<button class="${p.modo === v ? 'ativo' : ''}" data-acao="modo-macro" data-v="${v}"${v === 'gkg' && !num(p.peso) ? ' disabled' : ''}>${t}</button>`).join('')}</div>
      <div class="grade tres-col">${[['p', 'Proteína'], ['c', 'Carboidrato'], ['g', 'Gordura']].map(([k, rot]) =>
        campoNum('data-meta', k, rot, MODOS_MACRO.find(m => m[0] === p.modo)[2], exibeMacro(k))).join('')}</div>
      <p class="fraco pequeno" id="soma-macros">${somaMacros()}</p>
      <p class="fraco pequeno" id="nota-metas">${notaMetas(p)}</p>`;
  },

  alimento() {
    return `
      <header><button class="link destaque" data-acao="aba" data-t="dieta">Cancelar</button><h1>${esc(REFEICOES[busca.r])}</h1>
        <button class="link destaque" data-acao="criar-alimento">Criar</button></header>
      <input id="busca-alimento" class="campo" type="search" placeholder="Buscar alimento" value="${esc(busca.texto)}" autocomplete="off">
      <div class="segmentos largo">${[['todos', 'Todos'], ['favoritos', `${I.estrela} Favoritos`]].map(([v, t]) =>
        `<button class="${abaAlimento === v ? 'ativo' : ''}" data-acao="aba-alimento" data-v="${v}">${t}</button>`).join('')}</div>
      <div id="lista-alimentos">${listaAlimentos()}</div>
      <p class="fraco pequeno">Valores por 100 g: TACO (NEPA/UNICAMP) e USDA FoodData Central.</p>`;
  },

  'criar-alimento'() {
    return `
      <header><button class="link destaque" data-acao="voltar-alimento">Cancelar</button><h1>Criar alimento</h1>
        <button class="link destaque" data-acao="salvar-alimento">Salvar</button></header>
      <label class="rotulo">Nome<input id="al-nome" class="campo" value="${esc(busca.texto)}" autocomplete="off"></label>
      <h2>Valores em 100 g</h2>
      <div class="grade">${[['kcal', 'Calorias', 'kcal'], ['p', 'Proteína', 'g'], ['c', 'Carboidrato', 'g'], ['g', 'Gordura', 'g']].map(([k, rot, un]) =>
        campoNum('data-novo', k, rot, un, '')).join('')}
        ${campoNum('data-novo', 'porcao', 'Porção (opcional)', 'g', '')}</div>
      <p class="fraco pequeno">Copie da tabela nutricional da embalagem. Se ela mostra por porção, divida pela porção e multiplique por 100.</p>`;
  },

  progresso() {
    const ts = estado.treinos, sem = porSemana(ts);
    const nomes = [...new Set([...Object.keys(estado.recordes), ...exerciciosFeitos(ts)])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const nome = nomes.includes(tela.ex) ? tela.ex : nomes[0], rec = nome && estado.recordes[nome];
    const pts = nome ? historicoExercicio(ts, nome) : [];
    return `
      <header class="topo-grande"><h1>Progresso</h1></header>
      ${relatorioSemana(tela.ini ?? inicioSemana(Date.now()))}
      <button class="bloco recolher" data-acao="graficos" aria-expanded="${!!tela.graficos}">${I.grafico} Gráficos e recordes ${I.baixo}</button>
      ${tela.graficos ? `<h2>Cardio por semana (min)</h2>${grafico(sem, 'cardio')}
      <h2>Volume por semana (kg)</h2>${grafico(sem, 'volume')}
      <h2>Repetições por semana</h2>${grafico(sem, 'reps')}
      <h2>Duração dos treinos (min)</h2>${grafico(ts.map(t => ({ data: t.inicio, min: Math.round((t.fim - t.inicio) / 60000) })), 'min')}
      <h2>Por exercício</h2>
      ${nomes.length ? `<select id="ex-progresso" class="campo" aria-label="Exercício">${nomes.map(n => opt(n, nome)).join('')}</select>
        ${rec ? recordesHtml(rec) : ''}
        ${rec && !rec.maxKg ? `<h2>Repetições no treino</h2>${grafico(pts, 'reps')}`
          : `<h2>Carga máxima (kg)</h2>${grafico(pts, 'carga')}<h2>1RM estimado (kg)</h2>${grafico(pts, 'rm')}<h2>Volume (kg)</h2>${grafico(pts, 'volume')}`}`
        : '<p class="vazio">Conclua um treino para ver seu progresso.</p>'}` : ''}
      ${abas('progresso')}`;
  },
};

function render() { app.innerHTML = telas[tela.nome](); }

// Relógio do cardio: os arcos andam por CSS (atraso negativo = tempo já corrido), o texto muda a cada segundo.
function relogioCardio(ms) {
  const marcas = Array.from({ length: 60 }, (_, i) => `<line x1="120" y1="${i % 5 ? 5 : 2}" x2="120" y2="10" transform="rotate(${i * 6} 120 120)"${i % 5 ? '' : ' class="forte"'}/>`).join('');
  const txt = relogioTxt(ms);
  return `<div class="relogio-cardio"><svg viewBox="0 0 240 240" aria-hidden="true">${gradCardio}
      <g class="marcas">${marcas}</g>
      <circle class="trilha" cx="120" cy="120" r="98"/><circle class="arco-s" cx="120" cy="120" r="98" pathLength="1"/>
      <circle class="trilha fina" cx="120" cy="120" r="80"/><circle class="arco-m" cx="120" cy="120" r="80" pathLength="1"/></svg>
    <div class="relogio-txt"><b id="cardio-tempo"${txt.length > 5 ? ' class="longo"' : ''}>${txt}</b><small>${estado.atual ? 'no treino' : 'cardio'}</small></div></div>`;
}
const gradCardio = '<defs><linearGradient id="g-cardio" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b7bff"/><stop offset="1" stop-color="#8b5cff"/></linearGradient></defs>';
function desenharCardio(fixo) {
  const c = estado.cardio;
  cardioEl.classList.toggle('fixo', !!fixo);
  if (!c) { cardioEl.innerHTML = ''; return; }
  const ms = Date.now() - c.inicio, s = ms / 1000;
  cardioEl.style.setProperty('--s', `${(s % 60).toFixed(2)}s`);
  cardioEl.style.setProperty('--m', `${(s % 3600).toFixed(2)}s`);
  cardioEl.innerHTML = cardioAberto
    ? `<div class="veu" data-acao="cardio-min"><div class="folha cardio-painel" role="dialog" aria-label="Cardio" data-acao="nada" data-manter>
        <div class="cardio-topo"><button class="icone" data-acao="cardio-min" aria-label="Minimizar cardio">${I.baixo}</button>
          <span class="cardio-tipo">${icoCardio(c.tipo)} ${esc(c.tipo)}</span>
          <button class="icone perigo" data-acao="cardio-descartar" aria-label="Descartar cardio">${I.lixeira}</button></div>
        ${relogioCardio(ms)}
        <p class="fraco centro-txt">${estado.atual ? 'Conta junto com o tempo do treino.' : 'Fora do treino: vai para o histórico ao encerrar.'}</p>
        <button class="primario" data-acao="cardio-min">Minimizar</button>
        <button class="link perigo centro" data-acao="cardio-fim">Encerrar cardio</button></div></div>`
    : `<button class="cardio-mini" data-acao="cardio-max" aria-label="Abrir cardio">
        <span class="mini-anel"><svg viewBox="0 0 36 36" aria-hidden="true">${gradCardio}<circle class="trilha" cx="18" cy="18" r="15"/>
          <circle class="arco-s" cx="18" cy="18" r="15" pathLength="1"/></svg>${icoCardio(c.tipo)}</span>
        <span><small>${esc(c.tipo)}</small><b id="cardio-tempo">${relogioTxt(ms)}</b></span></button>`;
}
// Direção da entrada: abas deslizam para o lado da aba escolhida, telas mais fundas entram pela direita,
// voltar entra pela esquerda, treino/seletor/resumo sobem.
const ABAS = ['inicio', 'historico', 'progresso', 'dieta'], MODAIS = ['treino', 'escolher', 'criar-ex', 'resumo', 'alimento', 'criar-alimento', 'metas'];
const NIVEL = { ver: 1, detalhe: 1, rotina: 2, treino: 2, escolher: 3, resumo: 3, 'criar-ex': 4, metas: 2, alimento: 2, 'criar-alimento': 3 };
function direcao(de, para) {
  if (de === para) return 'fade';
  if (ABAS.includes(de) && ABAS.includes(para)) return ABAS.indexOf(para) > ABAS.indexOf(de) ? 'dir' : 'esq';
  if (MODAIS.includes(para) && !MODAIS.includes(de)) return 'cima';
  if (MODAIS.includes(de) && !MODAIS.includes(para)) return 'fade';
  const a = NIVEL[de] || 0, b = NIVEL[para] || 0;
  return b > a ? 'dir' : b < a ? 'esq' : 'fade';
}
function ir(nome, extra) {
  if (nome === 'rotina' || nome === 'treino') editando = nome;
  const de = tela.nome;
  tela = { nome, ...extra }; render(); scrollTo(0, 0);
  app.className = ''; void app.offsetWidth; app.classList.add('anim', 'anim-' + direcao(de, nome));
  clearTimeout(ir.t); ir.t = setTimeout(() => { app.className = ''; }, 600);
}
function fecharFolha() {
  const v = app.querySelector('.veu:not(.saindo)');
  if (!v) return;
  v.classList.add('saindo'); setTimeout(() => v.remove(), 220);
}
function folha(html) {
  app.querySelector('.veu')?.remove();
  app.insertAdjacentHTML('beforeend', `<div class="veu" data-acao="fechar"><div class="folha" role="dialog" data-acao="nada" data-manter>${html}</div></div>`);
}
const atualizaFolha = () => { const f = app.querySelector('.folha'); if (f) f.innerHTML = folhaRelogio(); };
const listar = () => { document.getElementById('lista').innerHTML = listaExercicios(); };
function fecharPicker(adicionou) { ir(editando); if (adicionou) scrollTo(0, document.body.scrollHeight); }
function iniciarDescanso(seg) { estado.atual.descansoFim = Date.now() + seg * 1000; destravarAudio(); }
// O histórico se liga à rotina pelo nome: renomear leva junto os treinos já feitos e o atual.
function renomearNoHistorico(antigo, novo) { for (const t of [...estado.treinos, estado.atual]) if (t?.rotina === antigo) t.rotina = novo; }
function abrirEditor(r) { rascunho = r; rascunhoOriginal = JSON.stringify(r); ir('rotina'); }

// Não sobrescreve um treino em andamento sem confirmação.
function comecar(treino) {
  if (estado.atual && !confirm('Já existe um treino em andamento. Descartar e começar outro?')) return;
  estado.atual = treino; salvar(); ir('treino');
}

const acoes = {
  aba(b) { ir(b.dataset.t); },
  iniciar() { comecar({ inicio: Date.now(), exercicios: [] }); },
  'usar-rotina'(b) {
    const t = treinoDaRotina(estado.rotinas[b.dataset.i], Date.now());
    for (const ex of t.exercicios) if (!ex.series.length) ex.series = seriesIniciais(ex.nome);
    comecar(t);
  },
  continuar() { ir('treino'); },
  minimizar() { ir('inicio'); },
  ver(b) { ir('ver', { i: +b.dataset.i }); },
  'grafico-campo'(b) { tela.campo = b.dataset.c; render(); },
  abrir(b) { ir('detalhe', { i: +b.dataset.i }); },

  'menu-rotina'(b) {
    const d = `data-i="${b.dataset.i}"`;
    folha(`<p class="folha-titulo">${esc(estado.rotinas[b.dataset.i].nome)}</p>${opcao('Editar rotina', 'editar-rotina', d)}
      ${opcao('Duplicar rotina', 'duplicar-rotina', d)}${opcao('Apagar rotina', 'apagar-rotina', d, 'perigo')}${opcao('Cancelar', 'fechar')}`);
  },
  'menu-ex'(b, ei) {
    const d = `data-ei="${ei}"`;
    folha(`<p class="folha-titulo">${esc(alvo().exercicios[ei].nome)}</p>${opcao('Substituir exercício', 'trocar-ex', d)}
      ${opcao('Mover para cima', 'mover', `${d} data-d="-1"`)}${opcao('Mover para baixo', 'mover', `${d} data-d="1"`)}
      ${opcao('Remover exercício', 'remover-ex', d, 'perigo')}${opcao('Cancelar', 'fechar')}`);
  },
  'menu-serie'(b, ei, si) {
    const d = `data-ei="${ei}" data-si="${si}"`;
    folha(`<p class="folha-titulo">Tipo da série</p>
      ${[['aquecimento', 'Aquecimento'], ['feeder', 'Feeder'], ['falha', 'Falha (0RM)'], ['rm1', '1RM']].map(([t, txt]) =>
        opcao(`<b class="tipo-${t}">${TIPOS[t]}</b> ${txt}`, 'tipo', `${d} data-tipo="${t}"`)).join('')}
      ${alvo().exercicios[ei].series[si].tipo === 'normal' ? '' : opcao('Tirar o tipo (volta ao número)', 'tipo', `${d} data-tipo="normal"`)}
      ${opcao('Remover série', 'apagar-serie', d, 'perigo')}${opcao('Cancelar', 'fechar')}`);
  },
  tipo(b, ei, si) { alvo().exercicios[ei].series[si].tipo = b.dataset.tipo; salvar(); render(); },
  'apagar-serie'(b, ei, si) { alvo().exercicios[ei].series.splice(si, 1); salvar(); render(); },
  'add-serie'(b, ei) {
    const l = alvo().exercicios[ei].series, u = l.at(-1);
    l.push({ ...novaSerie(), kg: u?.kg ?? '', reps: u?.reps ?? '' }); salvar(); render();
    app.querySelector(`[data-ei="${ei}"][data-si="${l.length - 1}"]`)?.closest('tr').classList.add('nova');
  },
  nota(b, ei) { alvo().exercicios[ei].nota = ''; render(); document.querySelector(`textarea[data-ei="${ei}"]`)?.focus(); },
  mover(b, ei) {
    const l = alvo().exercicios, j = ei + +b.dataset.d;
    if (j < 0 || j >= l.length) return;
    [l[ei], l[j]] = [l[j], l[ei]]; salvar(); render();
  },
  'remover-ex'(b, ei) {
    if (!confirm(`Remover ${alvo().exercicios[ei].nome}?`)) return;
    alvo().exercicios.splice(ei, 1); salvar(); render();
  },

  escolher() { picker = { sel: [], troca: null, busca: '', eq: '', mu: '' }; ir('escolher'); },
  'trocar-ex'(b, ei) { picker = { sel: [], troca: ei, busca: '', eq: '', mu: '' }; ir('escolher'); },
  'fechar-picker'() { fecharPicker(); },
  'marcar-ex'(b) {
    const nome = b.dataset.nome, p = picker;
    if (p.troca != null) { alvo().exercicios[p.troca].nome = nome; salvar(); return fecharPicker(); }
    p.sel = p.sel.includes(nome) ? p.sel.filter(n => n !== nome) : [...p.sel, nome];
    document.querySelectorAll('.item-ex').forEach(el => el.classList.toggle('sel', p.sel.includes(el.dataset.nome)));
    const btn = document.getElementById('add-sel');
    btn.hidden = !p.sel.length; btn.textContent = textoSel();
  },
  'add-sel'() {
    for (const nome of picker.sel) {
      alvo().exercicios.push({ nome, series: editando === 'treino' ? seriesIniciais(nome) : [novaSerie(), novaSerie(), novaSerie()] });
    }
    salvar(); fecharPicker(true);
  },
  'criar-ex'() { ir('criar-ex'); },
  'voltar-picker'() { ir('escolher'); },
  'salvar-ex'() {
    const nome = document.getElementById('ex-nome').value.trim();
    if (!nome) return alert('Dê um nome para o exercício.');
    if ([...EXERCICIOS, ...estado.custom].some(e => norm(e.nome) === norm(nome))) return alert('Já existe um exercício com esse nome.');
    estado.custom.push({ nome, equipamento: document.getElementById('ex-eq').value, musculo: document.getElementById('ex-mu').value, secundarios: [] });
    salvar();
    if (picker.troca != null) { alvo().exercicios[picker.troca].nome = nome; salvar(); return fecharPicker(); }
    Object.assign(picker, { sel: [...picker.sel, nome], busca: '', eq: '', mu: '' }); ir('escolher');
  },

  feita(b, ei, si) {
    const a = estado.atual, ex = a.exercicios[ei], s = ex.series[si];
    s.feita = !s.feita;
    if (s.feita) {
      const p = antes(ex)[si];
      if (p) { s.kg ||= p.kg; s.reps ||= p.reps; } // vazio = repete o anterior
      if (iniciaDescanso(ex.series, si)) iniciarDescanso(ex.descanso || estado.descanso);
      const [rec] = recordesDaSerie(estado.recordes, a, ei, si);
      if (rec && !a.avisados?.includes(ex.nome)) { (a.avisados ||= []).push(ex.nome); notificar(`🏆 ${textoRecorde(rec)}`); } // um aviso por exercício no treino
    }
    salvar(); render();
    if (s.feita) app.querySelector(`.check[data-ei="${ei}"][data-si="${si}"]`)?.classList.add('pop');
  },
  'copiar-ant'(b, ei, si) {
    const ex = estado.atual.exercicios[ei], p = antes(ex)[si];
    Object.assign(ex.series[si], { kg: p.kg, reps: p.reps }); salvar(); render();
  },
  descanso(b) {
    const d = +b.dataset.d;
    if (d) estado.atual.descansoFim += d * 1000; // só este descanso; o padrão fica igual
    else delete estado.atual.descansoFim;
    salvar(); render();
  },
  relogio() { relog.dur = estado.descanso; folha(folhaRelogio()); },
  'relogio-modo'(b) { relog.modo = b.dataset.m; atualizaFolha(); },
  'relogio-ajuste'(b) { relog.dur = Math.max(15, relog.dur + +b.dataset.d); atualizaFolha(); },
  'relogio-iniciar'() { iniciarDescanso(relog.dur); salvar(); render(); },
  'cron-alternar'() {
    if (cron.inicio) { cron.acum += Date.now() - cron.inicio; cron.inicio = 0; } else { cron.inicio = Date.now(); destravarAudio(); }
    atualizaFolha();
  },
  'cron-zerar'() { cron = { inicio: 0, acum: 0 }; atualizaFolha(); },

  cardio() {
    if (estado.cardio) { cardioAberto = true; return desenharCardio(); }
    folha(`<p class="folha-titulo">Iniciar cardio</p>${TIPOS_CARDIO.map(t => opcao(`${icoCardio(t)} ${esc(t)}`, 'cardio-tipo', `data-tipo="${esc(t)}"`)).join('')}
      ${opcao('Cancelar', 'fechar')}`);
  },
  'cardio-tipo'(b) {
    estado.cardio = { tipo: b.dataset.tipo, inicio: Date.now() }; cardioAberto = true;
    salvar(); render(); desenharCardio();
  },
  'cardio-max'() { cardioAberto = true; desenharCardio(); },
  'cardio-min'() {
    const v = cardioEl.querySelector('.veu');
    if (!v || v.classList.contains('saindo')) return;
    v.classList.add('saindo'); setTimeout(() => { cardioAberto = false; desenharCardio(); }, 220);
  },
  'cardio-fim'() {
    const c = estado.cardio, agora = Date.now(), t = tempo(agora - c.inicio);
    if (!confirm(`Encerrar ${c.tipo} (${t})?`)) return;
    const reg = encerrarCardio(c, agora);
    estado.cardio = null; cardioAberto = false;
    if (estado.atual) { (estado.atual.cardio ??= []).push(reg); notificar(`${c.tipo}: ${t} somado ao treino`); }
    else {
      estado.treinos = podar([...estado.treinos, { inicio: c.inicio, fim: agora, exercicios: [], cardio: [reg], nRecordes: 0 }], agora);
      notificar(`${c.tipo}: ${t} salvo no histórico`);
    }
    salvar(); desenharCardio(); render();
  },
  'cardio-descartar'() {
    const c = estado.cardio;
    if (!confirm(`Descartar ${c.tipo} (${tempo(Date.now() - c.inicio)})? Nada será salvo.`)) return;
    estado.cardio = null; cardioAberto = false; salvar(); desenharCardio(); render();
  },

  concluir() {
    const agora = Date.now(), c = estado.cardio; // cardio em andamento é encerrado junto e entra no treino
    const f = finalizar(c ? { ...estado.atual, cardio: [...(estado.atual.cardio || []), encerrarCardio(c, agora)] } : estado.atual, agora);
    if (!f) return alert('Marque pelo menos uma série como feita (ou faça um cardio) para concluir. Para sair sem salvar, use "Descartar treino".');
    if (!confirm(`Concluir o treino? Séries não marcadas serão descartadas.${c ? ' O cardio em andamento será encerrado.' : ''}`)) return;
    estado.cardio = null; cardioAberto = false; desenharCardio();
    delete f.descansoFim; delete f.avisados;
    const anteriores = estado.treinos, { recordes, eventos } = atualizarRecordes(estado.recordes, f); // recordes só valem ao concluir
    f.nRecordes = eventos.length;
    const ant = f.rotina ? anteriores.findLast(t => t.rotina === f.rotina) : null;
    estado.treinos = podar([...anteriores, f], Date.now());
    const semana = evolucaoSemanal(estado.treinos, Date.now());
    estado.recordes = recordes; estado.atual = null; salvar();
    if (semana.notificar) notificar(`📈 ${textoSemana(semana)}`);
    ir('resumo', { t: f, eventos, evol: evolucao(anteriores, f), ant, semana });
  },
  descartar() {
    if (!confirm(`Descartar treino? Nada será salvo${estado.cardio ? ', nem o cardio em andamento' : ''}.`)) return;
    estado.atual = null; estado.cardio = null; cardioAberto = false; salvar(); desenharCardio(); ir('inicio');
  },
  apagar() {
    if (!confirm('Apagar este treino?')) return;
    // Recalcula os recordes desses exercícios sem o treino apagado (ex.: digitou 800 kg em vez de 80).
    const t = estado.treinos.splice(tela.i, 1)[0], r = recordesDoHistorico(estado.treinos);
    for (const ex of t.exercicios) r[ex.nome] ? estado.recordes[ex.nome] = r[ex.nome] : delete estado.recordes[ex.nome];
    salvar(); ir('historico');
  },

  dia(b) { dia = somaDia(dia, +b.dataset.d); render(); },
  boneco(b) { estado.boneco = b.dataset.v; salvar(); render(); },
  residuais() { estado.residuais = !estado.residuais; salvar(); render(); },
  graficos() { tela.graficos = !tela.graficos; render(); },
  semana(b) { // +8 dias cai na terça seguinte: volta para a segunda mesmo com horário de verão
    const ini = tela.ini ?? inicioSemana(Date.now());
    tela.ini = inicioSemana(+b.dataset.d < 0 ? ini - 1 : ini + 8 * DIA); render();
  },
  metas() {
    const d = estado.dieta;
    perfilEd = { sexo: 'M', idade: '', peso: '', altura: '', gordura: '', atividade: 'moderado', objetivo: 'manter', modo: 'g', ...d.perfil, metas: { ...d.metas } };
    ir('metas');
  },
  sexo(b) { perfilEd.sexo = b.dataset.v; atualizaMetas(); render(); },
  'modo-macro'(b) { perfilEd.modo = b.dataset.v; render(); },
  'salvar-metas'() {
    const m = perfilEd.metas, kcal = num(m.kcal);
    if (!(kcal >= 800 && kcal <= 8000)) return alert('Calorias da meta devem estar entre 800 e 8000. Preencha o perfil ou ajuste a meta.');
    if (['p', 'c', 'g'].some(k => !(num(m[k]) >= 0))) return alert('Confira as metas de macros.');
    const { metas, ...perfil } = perfilEd;
    estado.dieta.perfil = perfil;
    estado.dieta.metas = { kcal, p: Math.round(num(m.p)), c: Math.round(num(m.c)), g: Math.round(num(m.g)) };
    salvar(); ir('dieta');
  },
  'aba-alimento'(b) {
    abaAlimento = b.dataset.v;
    app.querySelectorAll('[data-acao="aba-alimento"]').forEach(x => x.classList.toggle('ativo', x === b));
    document.getElementById('lista-alimentos').innerHTML = listaAlimentos();
  },
  favoritar(b) {
    const l = estado.dieta.favoritos, n = b.dataset.nome, i = l.indexOf(n);
    if (i < 0) l.push(n); else l.splice(i, 1);
    salvar(); document.getElementById('lista-alimentos').innerHTML = listaAlimentos();
  },
  'add-alimento'(b) { busca = { r: +b.dataset.r, texto: '' }; ir('alimento'); },
  'escolher-alimento'(b) {
    const a = achaAlimento(b.dataset.nome);
    itemEd = { i: null, r: busca.r, nome: a.nome, gramas: a.porcao?.g || 100, kcal: a.kcal, p: a.p, c: a.c, g: a.g };
    folha(folhaItem());
  },
  'editar-item'(b) { itemEd = { ...estado.dieta.dias[dia][b.dataset.i], i: +b.dataset.i }; folha(folhaItem()); },
  'gramas-rapido'(b) {
    itemEd.gramas = +b.dataset.g; document.getElementById('gramas').value = itemEd.gramas;
    document.getElementById('previa').innerHTML = previaItem();
  },
  'salvar-item'() {
    const { i, ...x } = itemEd;
    x.gramas = num(x.gramas);
    if (!(x.gramas > 0)) return alert('Informe a quantidade em gramas.');
    const l = estado.dieta.dias[dia] ??= [];
    if (i == null) l.push(x); else l[i] = x;
    salvar();
    if (tela.nome === 'dieta') render(); else ir('dieta');
  },
  'remover-item'() {
    const l = estado.dieta.dias[dia];
    l.splice(itemEd.i, 1); if (!l.length) delete estado.dieta.dias[dia];
    salvar(); render();
  },
  'criar-alimento'() { ir('criar-alimento'); },
  'voltar-alimento'() { ir('alimento'); },
  'salvar-alimento'() {
    const nome = document.getElementById('al-nome').value.trim(), v = k => num(app.querySelector(`[data-novo="${k}"]`).value);
    if (!nome) return alert('Dê um nome para o alimento.');
    if ([...ALIMENTOS, ...estado.dieta.alimentos].some(a => norm(a.nome) === norm(nome))) return alert('Já existe um alimento com esse nome.');
    if (!(v('kcal') > 0)) return alert('Informe as calorias em 100 g.');
    const a = { nome, categoria: 'Meus alimentos', kcal: v('kcal'), p: v('p'), c: v('c'), g: v('g') };
    if (v('porcao') > 0) a.porcao = { nome: '1 porção', g: v('porcao') };
    estado.dieta.alimentos.push(a); salvar();
    busca.texto = ''; ir('alimento'); acoes['escolher-alimento']({ dataset: { nome } });
  },

  'tornar-rotina'() {
    const t = estado.treinos[tela.i];
    // A rotina de onde o treino saiu vem primeiro.
    const rs = estado.rotinas.map((r, i) => [r, i]).sort(([a], [b]) => (b.nome === t.rotina) - (a.nome === t.rotina));
    folha(`<p class="folha-titulo">Tornar rotina</p>${opcao('Salvar como nova rotina', 'rotina-nova')}
      ${rs.map(([r, i]) => opcao(`Salvar em cima de "${esc(r.nome)}"`, 'rotina-em-cima', `data-i="${i}"`)).join('')}${opcao('Cancelar', 'fechar')}`);
  },
  'rotina-nova'() {
    const t = estado.treinos[tela.i], livre = t.rotina && !estado.rotinas.some(r => norm(r.nome) === norm(t.rotina));
    abrirEditor({ i: null, nome: livre ? t.rotina : '', exercicios: exerciciosDoTreino(t) });
  },
  'rotina-em-cima'(b) {
    const i = +b.dataset.i, r = estado.rotinas[i];
    if (!confirm(`Trocar os exercícios e séries da rotina "${r.nome}" pelos deste treino?`)) return;
    r.exercicios = exerciciosDoTreino(estado.treinos[tela.i]); salvar(); ir('ver', { i });
  },
  renomear() {
    folha(`<p class="folha-titulo">Nome ${estado.rotinas.some(r => r.nome === estado.atual.rotina) ? 'da rotina' : 'do treino'}</p>
      <input id="nome-treino" class="campo" value="${esc(estado.atual.rotina)}" placeholder="Nome" aria-label="Nome" autocomplete="off">
      <button class="primario" data-acao="salvar-nome" data-manter>Salvar</button>`);
    document.getElementById('nome-treino').focus();
  },
  'salvar-nome'() {
    const a = estado.atual, nome = document.getElementById('nome-treino').value.trim(), r = estado.rotinas.find(x => x.nome === a.rotina);
    if (!nome) return alert('Dê um nome.');
    if (estado.rotinas.some(x => x !== r && norm(x.nome) === norm(nome))) return alert('Já existe uma rotina com esse nome.');
    if (r) { renomearNoHistorico(r.nome, nome); r.nome = nome; } else a.rotina = nome; // treino livre: só dá nome a este treino
    salvar(); render();
  },

  'dia-rotina'(b) {
    const d = +b.dataset.d, ds = rascunho.dias || [];
    rascunho.dias = ds.includes(d) ? ds.filter(x => x !== d) : [...ds, d].sort(); render();
  },
  'nova-rotina'() { abrirEditor({ i: null, nome: '', exercicios: [] }); },
  'editar-rotina'(b) { abrirEditor({ i: +b.dataset.i, ...structuredClone(estado.rotinas[b.dataset.i]) }); },
  'duplicar-rotina'(b) {
    const i = +b.dataset.i, r = structuredClone(estado.rotinas[i]);
    r.nome += ' (cópia)'; r.dias = []; estado.rotinas.splice(i + 1, 0, r); salvar(); ir('inicio');
  },
  'apagar-rotina'(b) {
    const i = b.dataset.i != null ? +b.dataset.i : rascunho.i;
    if (!confirm(`Apagar a rotina ${estado.rotinas[i].nome}? O histórico dos treinos continua.`)) return;
    estado.rotinas.splice(i, 1); salvar(); ir('inicio');
  },
  'cancelar-rotina'() {
    if (JSON.stringify(rascunho) !== rascunhoOriginal && !confirm('Descartar alterações?')) return;
    rascunho.i == null ? ir('inicio') : ir('ver', { i: rascunho.i });
  },
  'salvar-rotina'() {
    if (!rotinaValida()) return;
    const { i, ...r } = rascunho;
    r.nome = r.nome.trim();
    if (estado.rotinas.some((x, j) => j !== i && norm(x.nome) === norm(r.nome))) return alert('Já existe uma rotina com esse nome.');
    if (i == null) estado.rotinas.push(r);
    else {
      renomearNoHistorico(estado.rotinas[i].nome, r.nome);
      estado.rotinas[i] = r;
    }
    salvar(); i == null ? ir('inicio') : ir('ver', { i });
  },

  async exportar() {
    const nome = `treinos-${new Date().toISOString().slice(0, 10)}.json`;
    const arquivo = new File([JSON.stringify(estado)], nome, { type: 'application/json' });
    if (navigator.canShare?.({ files: [arquivo] })) return navigator.share({ files: [arquivo] }).catch(() => {});
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(arquivo), download: nome });
    a.click(); URL.revokeObjectURL(a.href);
  },
  importar() { document.getElementById('arquivo').click(); },
};

function clique(e) {
  const b = e.target.closest('[data-acao]');
  if (!b) return;
  if (!b.hasAttribute('data-manter')) fecharFolha();
  acoes[b.dataset.acao]?.(b, +b.dataset.ei, +b.dataset.si);
}
app.addEventListener('click', clique);

// Arrastar uma série para a direita remove (passou de 40% da largura). Rolar a tela continua: td tem touch-action pan-y.
let arrasto = null, arrastou = false;
app.addEventListener('pointerdown', e => {
  const tr = !arrasto?.fundo && e.button === 0 && e.target.closest('.ex table:not(.simples) tbody tr');
  if (tr) arrasto = { tr, id: e.pointerId, x: e.clientX, y: e.clientY };
});
app.addEventListener('pointermove', e => {
  const a = arrasto;
  if (!a || e.pointerId !== a.id) return;
  const dx = e.clientX - a.x, dy = Math.abs(e.clientY - a.y);
  if (!a.fundo) {
    if (dy > 10 || dx < -10) { arrasto = null; return; }
    if (dx < 12) return;
    const { tr } = a, ex = tr.closest('.ex'), r = tr.getBoundingClientRect(), s = ex.getBoundingClientRect();
    a.fundo = Object.assign(document.createElement('div'), { className: 'fundo-remover', textContent: 'Remover' });
    a.fundo.style.cssText = `top:${r.top - s.top}px;height:${r.height}px`;
    ex.append(a.fundo); ex.classList.add('arrastando'); tr.classList.add('arrasta'); tr.setPointerCapture(e.pointerId);
    arrastou = true; document.activeElement?.blur();
  }
  a.dx = Math.max(0, dx);
  a.tr.style.setProperty('--x', `${a.dx}px`); a.fundo.style.width = `${a.dx}px`;
  a.fundo.classList.toggle('vai', a.dx > a.tr.offsetWidth * .4);
});
function soltar(e) {
  const a = arrasto;
  if (!a || e.pointerId !== a.id) return;
  arrasto = null;
  if (!a.fundo) return;
  setTimeout(() => { arrastou = false; }, 100);
  const { tr, fundo } = a, ex = tr.closest('.ex'), { ei, si } = tr.querySelector('.serie').dataset;
  const remove = e.type === 'pointerup' && fundo.classList.contains('vai'), x = `${remove ? tr.offsetWidth : 0}px`;
  tr.classList.add('solta'); fundo.classList.add('solta'); tr.style.setProperty('--x', x); fundo.style.width = x;
  setTimeout(() => {
    if (!tr.isConnected) return; // a tela mudou no meio: os índices podem não valer mais
    if (remove) return acoes['apagar-serie'](null, +ei, +si);
    fundo.remove(); tr.classList.remove('arrasta', 'solta'); ex.classList.remove('arrastando');
  }, 200);
}
app.addEventListener('dragstart', e => { if (e.target.closest?.('.ex')) e.preventDefault(); }); // sem isto o navegador arrasta o texto selecionado para dentro dos campos
addEventListener('pointerup', soltar);
addEventListener('pointercancel', soltar);
app.addEventListener('click', e => { if (arrastou) { e.stopPropagation(); e.preventDefault(); } }, true); // soltar em cima de um botão não é toque
cardioEl.addEventListener('click', clique);

// Recalcula as metas sugeridas quando muda o perfil (sobrescreve o que foi ajustado à mão).
function atualizaMetas() {
  const r = calculoMetas(perfilEd);
  if (!r.erro) perfilEd.metas = { kcal: r.kcal, p: r.p, c: r.c, g: r.g };
  const el = document.getElementById('calculo');
  if (!el) return;
  el.innerHTML = calculoHtml(r);
  document.getElementById('nota-metas').textContent = notaMetas(perfilEd);
  const kc = app.querySelector('[data-meta="kcal"]'); if (kc) kc.value = perfilEd.metas.kcal ?? '';
  const gk = app.querySelector('[data-acao="modo-macro"][data-v="gkg"]'); if (gk) gk.disabled = !num(perfilEd.peso);
  atualizaMacros();
}
function campo(e) {
  const { ei, si, campo: c, campoEx, perfil, meta } = e.target.dataset, v = e.target.value;
  if (perfil) { perfilEd[perfil] = v; atualizaMetas(); }
  else if (meta === 'kcal') {
    // Em % as porcentagens ficam e os gramas acompanham a nova caloria; nos outros modos os gramas ficam.
    const pct = perfilEd.modo === 'pct' && ['p', 'c', 'g'].map(k => num(app.querySelector(`[data-meta="${k}"]`)?.value));
    perfilEd.metas.kcal = v;
    if (pct) ['p', 'c', 'g'].forEach((k, i) => { perfilEd.metas[k] = paraGramas(pct[i], k, 'pct', ctxMacro()); });
    atualizaMacros();
  } else if (meta) { perfilEd.metas[meta] = paraGramas(num(v), meta, perfilEd.modo, ctxMacro()); atualizaMacros(meta); }
  else if (e.target.id === 'gramas') { itemEd.gramas = v; document.getElementById('previa').innerHTML = previaItem(); }
  else if (e.target.id === 'busca-alimento') { busca.texto = v; document.getElementById('lista-alimentos').innerHTML = listaAlimentos(); }
  else if (c) {
    alvo().exercicios[ei].series[si][c] = v; salvar();
    if (tela.nome === 'treino') {
      document.getElementById('stats').innerHTML = statsTreino(estado.atual);
      document.getElementById(`rm-${ei}`).innerHTML = texto1RM(estado.atual.exercicios[ei]);
    }
  } else if (campoEx) { alvo().exercicios[ei][campoEx] = campoEx === 'descanso' ? +v : v; salvar(); }
  else if (e.target.id === 'busca') { picker.busca = v; listar(); }
  else if (e.target.id === 'f-eq' || e.target.id === 'f-mu') { picker[e.target.id.slice(2)] = v; listar(); }
  else if (e.target.id === 'nome-rotina') { rascunho.nome = v; document.getElementById('salvar-rotina').disabled = !rotinaValida(); }
}
app.addEventListener('input', e => { if (e.target.tagName !== 'SELECT') campo(e); });

app.addEventListener('change', async e => {
  if (e.target.tagName === 'SELECT') campo(e);
  if (e.target.id === 'ex-progresso') { tela.ex = e.target.value; return render(); }
  if (e.target.id !== 'arquivo' || !e.target.files[0]) return;
  try {
    const dados = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(dados.treinos) || !dados.treinos.every(t => Array.isArray(t.exercicios))) throw 0;
    if (!confirm(`Substituir os dados atuais (treinos, rotinas e dieta) por ${dados.treinos.length} treinos do backup?`)) return;
    estado = migrarTudo({ ...novo(), ...dados }, Date.now()); salvar(); ir('inicio');
  } catch { alert('Arquivo de backup inválido.'); }
});

setInterval(() => {
  if (cron.inicio) { const c = document.getElementById('cron-valor'); if (c) c.textContent = mmss(cron.acum + Date.now() - cron.inicio); }
  const ct = estado.cardio && document.getElementById('cardio-tempo');
  if (ct) { ct.textContent = relogioTxt(Date.now() - estado.cardio.inicio); ct.classList.toggle('longo', ct.textContent.length > 5); }
  const a = estado.atual;
  if (!a) return;
  const c = document.getElementById('cronometro');
  if (c) c.textContent = tempo(Date.now() - a.inicio);
  if (!a.descansoFim) return;
  const resta = a.descansoFim - Date.now();
  if (resta > 0) {
    const t = document.getElementById('descanso-tempo');
    if (t) t.textContent = regressivo(resta);
  } else {
    delete a.descansoFim; salvar(); bip();
    document.getElementById('descanso')?.remove(); // sem render: não tira o foco do campo sendo digitado
  }
}, 1000);

if (!carregouMal) salvar(); // grava a migração/poda feita ao carregar; não sobrescreve dados que não deu para ler
render();
desenharCardio(true);
// iOS pausa a página em segundo plano: ao voltar, redesenha para os arcos acompanharem o tempo real.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  desenharCardio(true);
  // App fica vivo em segundo plano: se virou o dia, a Dieta que estava em "Hoje" e a rotina de hoje passam para o dia novo.
  const h = chaveDia(Date.now());
  if (h !== hojeVisto) { if (dia === hojeVisto) dia = h; hojeVisto = h; if (tela.nome === 'dieta' || tela.nome === 'inicio') render(); }
});
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
