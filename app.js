import {
  EXERCICIOS, MUSCULOS, EQUIPAMENTOS, novaSerie, rotulos, infoExercicio, migrar, podar, treinoDaRotina,
  atualizarRecordes, recordesDaSerie, textoRecorde, resumo, seriesAnteriores, iniciaDescanso, evolucao,
  evolucaoSemanal, divisaoMuscular, porSemana, exerciciosFeitos, recentes, historicoExercicio, finalizar, num, fmt,
  recordesDoHistorico, norm, TIPOS_CARDIO, encerrarCardio, tempoCardio,
} from './logic.js';

const CHAVE = 'treino-v1';
const app = document.getElementById('app'), cardioEl = document.getElementById('cardio');
let estado = carregar();
let tela = { nome: estado.atual ? 'treino' : 'inicio' };
let editando = 'treino'; // 'rotina' | 'treino': para onde vão os campos dos blocos de exercício
let rascunho = null, rascunhoOriginal = ''; // rotina sendo editada; só vai para o estado ao salvar
let picker = null; // { sel: [], troca: índice ou null, busca, eq, mu }
let relog = { modo: 'timer', dur: 120 }, cron = { inicio: 0, acum: 0 };
let audio = null, carregouMal = false;
let cardioAberto = false; // painel do cardio aberto ou minimizado (só tela, não vai para o estado)

// Sem `recordes` aqui: dados antigos sem esse campo têm os recordes reconstruídos em migrar().
function novo() { return { treinos: [], atual: null, custom: [], rotinas: [], descanso: 90 }; }
function carregar() {
  const bruto = localStorage.getItem(CHAVE);
  // Cópia única dos dados antes da primeira migração para o formato novo (dá para voltar atrás).
  if (bruto && !localStorage.getItem(`${CHAVE}-antes-v2`)) localStorage.setItem(`${CHAVE}-antes-v2`, bruto);
  try { return migrar({ ...novo(), ...JSON.parse(bruto) }, Date.now()); }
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

// Aviso no topo do app + notificação do sistema se permitida (Notification não existe no Safari fora da Tela de Início).
function notificar(texto) {
  const el = Object.assign(document.createElement('div'), { className: 'aviso', textContent: texto });
  el.setAttribute('role', 'status');
  document.getElementById('avisos').append(el);
  setTimeout(() => el.remove(), 4000);
  if (window.Notification?.permission === 'granted') {
    navigator.serviceWorker?.ready.then(r => r.showNotification('GDT', { body: texto, icon: 'gdt-180.png' })).catch(() => {});
  }
}
function pedirPermissao() { // só a partir de um toque
  try { if (window.Notification?.permission === 'default') return Promise.resolve(Notification.requestPermission()).catch(() => {}); } catch {}
  return Promise.resolve();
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

const abas = atual => `<nav class="abas">${[['inicio', 'Treino', I.halter], ['historico', 'Histórico', I.relogio], ['progresso', 'Progresso', I.grafico]]
  .map(([t, txt, ic]) => `<button class="${t === atual ? 'ativo' : ''}" data-acao="aba" data-t="${t}"${t === atual ? ' aria-current="page"' : ''}>${ic}<span>${txt}</span></button>`).join('')}</nav>`;

function tabelaSimples(series) {
  const rot = rotulos(series);
  return `<table class="simples"><thead><tr><th>SÉRIE</th><th>KG</th><th>REPS</th></tr></thead><tbody>
    ${series.map((s, i) => `<tr><td class="tipo-${esc(s.tipo)}">${rot[i]}</td><td>${esc(s.kg) || '-'}</td><td>${esc(s.reps) || '-'}</td></tr>`).join('')}
  </tbody></table>`;
}

// Bloco editável: rotina (SÉRIE | KG | REPS) ou treino ativo (+ ANTERIOR e ✓).
function blocoEx(ex, ei, ativo) {
  const ant = ativo ? seriesAnteriores(estado.treinos, ex.nome, estado.atual.rotina) : [];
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

const telas = {
  inicio() {
    const a = estado.atual;
    const cards = estado.rotinas.map((r, i) => `
      <div class="card rotina" style="--i:${i}">
        <button class="corpo" data-acao="ver" data-i="${i}"><b>${esc(r.nome)}</b>
          <span>${r.exercicios.map(e => esc(e.nome)).join(', ')}</span></button>
        <button class="mais" data-acao="menu-rotina" data-i="${i}" aria-label="Opções da rotina">${I.mais}</button>
        <button class="primario" data-acao="usar-rotina" data-i="${i}">Começar rotina</button>
      </div>`).join('');
    return `
      <header class="topo-grande"><div class="marca"><span class="logo">${I.halter}</span>GDT<small>Gym Diary Tracker</small></div><h1>Treino</h1></header>
      ${a ? `<button class="andamento" data-acao="continuar"><span>Treino em andamento · <b id="cronometro">${tempo(Date.now() - a.inicio)}</b></span>
        <span class="destaque">Retomar ›</span></button>` : ''}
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
    const feitos = estado.treinos.filter(t => t.rotina === r.nome), ultimo = feitos.at(-1);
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
        ${tabelaSimples(ultimo?.exercicios.find(e => e.nome === ex.nome)?.series || ex.series)}</section>`).join('')}`;
  },

  rotina() {
    const r = rascunho;
    return `
      <header><button class="link destaque" data-acao="cancelar-rotina">Cancelar</button><h1>${r.i == null ? 'Criar rotina' : 'Editar rotina'}</h1>
        <button class="pill" id="salvar-rotina" data-acao="salvar-rotina"${rotinaValida() ? '' : ' disabled'}>Salvar</button></header>
      <input id="nome-rotina" class="titulo-campo" placeholder="Título da rotina" value="${esc(r.nome)}" autocomplete="off">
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
        <h1>${esc(a.rotina || 'Treino')}</h1>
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
      <h2>Grupos musculares</h2>${barras(divisaoMuscular(t, info))}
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
      ${cardioHtml(t)}
      ${t.exercicios.map(ex => `<section class="ex">${cabecalhoEx(ex.nome)}${ex.nota ? `<p class="fraco">${esc(ex.nota)}</p>` : ''}
        ${tabelaSimples(ex.series)}</section>`).join('')}
      <h2>Grupos musculares</h2>${barras(divisaoMuscular(t, info))}`;
  },

  progresso() {
    const ts = estado.treinos, sem = porSemana(ts), N = window.Notification;
    const nomes = [...new Set([...Object.keys(estado.recordes), ...exerciciosFeitos(ts)])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const nome = nomes.includes(tela.ex) ? tela.ex : nomes[0], rec = nome && estado.recordes[nome];
    const pts = nome ? historicoExercicio(ts, nome) : [];
    const notif = !N ? '<p class="fraco">Para receber notificações de recordes, adicione o app à Tela de Início (Compartilhar › Adicionar à Tela de Início).</p>'
      : N.permission === 'granted' ? '<p class="fraco">Notificações de recordes ativadas.</p>'
      : N.permission === 'denied' ? '<p class="fraco">Notificações bloqueadas. Libere em Ajustes › Notificações › GDT.</p>'
      : '<button class="secundario" data-acao="permitir">Ativar notificações de recordes</button>';
    return `
      <header class="topo-grande"><h1>Progresso</h1></header>
      ${notif}
      <h2>Volume por semana (kg)</h2>${grafico(sem, 'volume')}
      <h2>Repetições por semana</h2>${grafico(sem, 'reps')}
      <h2>Duração dos treinos (min)</h2>${grafico(ts.map(t => ({ data: t.inicio, min: Math.round((t.fim - t.inicio) / 60000) })), 'min')}
      <h2>Por exercício</h2>
      ${nomes.length ? `<select id="ex-progresso" class="campo" aria-label="Exercício">${nomes.map(n => opt(n, nome)).join('')}</select>
        ${rec ? recordesHtml(rec) : ''}
        ${rec && !rec.maxKg ? `<h2>Repetições no treino</h2>${grafico(pts, 'reps')}`
          : `<h2>Carga máxima (kg)</h2>${grafico(pts, 'carga')}<h2>1RM estimado (kg)</h2>${grafico(pts, 'rm')}<h2>Volume (kg)</h2>${grafico(pts, 'volume')}`}`
        : '<p class="vazio">Conclua um treino para ver seu progresso.</p>'}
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
          <span class="cardio-tipo">${icoCardio(c.tipo)} ${esc(c.tipo)}</span><span></span></div>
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
const ABAS = ['inicio', 'historico', 'progresso'], MODAIS = ['treino', 'escolher', 'criar-ex', 'resumo'];
const NIVEL = { ver: 1, detalhe: 1, rotina: 2, treino: 2, escolher: 3, resumo: 3, 'criar-ex': 4 };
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
function abrirEditor(r) { rascunho = r; rascunhoOriginal = JSON.stringify(r); ir('rotina'); }

// Não sobrescreve um treino em andamento sem confirmação.
function comecar(treino) {
  if (estado.atual && !confirm('Já existe um treino em andamento. Descartar e começar outro?')) return;
  pedirPermissao();
  estado.atual = treino; salvar(); ir('treino');
}

const acoes = {
  aba(b) { ir(b.dataset.t); },
  iniciar() { comecar({ inicio: Date.now(), exercicios: [] }); },
  'usar-rotina'(b) { comecar(treinoDaRotina(estado.rotinas[b.dataset.i], Date.now())); },
  continuar() { ir('treino'); },
  minimizar() { ir('inicio'); },
  ver(b) { ir('ver', { i: +b.dataset.i }); },
  'grafico-campo'(b) { tela.campo = b.dataset.c; render(); },
  abrir(b) { ir('detalhe', { i: +b.dataset.i }); },
  permitir() { pedirPermissao().then(render); },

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
      ${[['aquecimento', 'W', 'Aquecimento'], ['normal', '1', 'Normal'], ['falha', 'F', 'Falha'], ['drop', 'D', 'Drop set']].map(([t, l, txt]) =>
        opcao(`<b class="tipo-${t}">${l}</b> ${txt}`, 'tipo', `${d} data-tipo="${t}"`)).join('')}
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
      const ant = editando === 'treino' ? seriesAnteriores(estado.treinos, nome, estado.atual.rotina) : [];
      alvo().exercicios.push({ nome, series: ant.length ? ant.map(s => novaSerie(s.tipo)) : [novaSerie(), novaSerie(), novaSerie()] });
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
      const p = seriesAnteriores(estado.treinos, ex.nome, a.rotina)[si];
      if (p) { s.kg ||= p.kg; s.reps ||= p.reps; } // vazio = repete o anterior
      if (iniciaDescanso(ex.series, si)) iniciarDescanso(ex.descanso || estado.descanso);
      for (const e of recordesDaSerie(estado.recordes, a, ei, si)) notificar(`🏆 ${textoRecorde(e)}`);
    }
    salvar(); render();
    if (s.feita) app.querySelector(`.check[data-ei="${ei}"][data-si="${si}"]`)?.classList.add('pop');
  },
  'copiar-ant'(b, ei, si) {
    const ex = estado.atual.exercicios[ei], p = seriesAnteriores(estado.treinos, ex.nome, estado.atual.rotina)[si];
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

  concluir() {
    const agora = Date.now(), c = estado.cardio; // cardio em andamento é encerrado junto e entra no treino
    const f = finalizar(c ? { ...estado.atual, cardio: [...(estado.atual.cardio || []), encerrarCardio(c, agora)] } : estado.atual, agora);
    if (!f) return alert('Marque pelo menos uma série como feita (ou faça um cardio) para concluir. Para sair sem salvar, use "Descartar treino".');
    if (!confirm(`Concluir o treino? Séries não marcadas serão descartadas.${c ? ' O cardio em andamento será encerrado.' : ''}`)) return;
    estado.cardio = null; cardioAberto = false; desenharCardio();
    delete f.descansoFim;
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

  'nova-rotina'() { abrirEditor({ i: null, nome: '', exercicios: [] }); },
  'editar-rotina'(b) { abrirEditor({ i: +b.dataset.i, ...structuredClone(estado.rotinas[b.dataset.i]) }); },
  'duplicar-rotina'(b) {
    const i = +b.dataset.i, r = structuredClone(estado.rotinas[i]);
    r.nome += ' (cópia)'; estado.rotinas.splice(i + 1, 0, r); salvar(); ir('inicio');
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
      const antigo = estado.rotinas[i].nome; // renomear mantém o histórico ligado à rotina
      for (const t of [...estado.treinos, estado.atual]) if (t?.rotina === antigo) t.rotina = r.nome;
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
cardioEl.addEventListener('click', clique);

function campo(e) {
  const { ei, si, campo: c, campoEx } = e.target.dataset, v = e.target.value;
  if (c) {
    alvo().exercicios[ei].series[si][c] = v; salvar();
    if (tela.nome === 'treino') document.getElementById('stats').innerHTML = statsTreino(estado.atual);
  } else if (campoEx) { alvo().exercicios[ei][campoEx] = campoEx === 'descanso' ? +v : v; salvar(); }
  else if (e.target.id === 'busca') { picker.busca = v; listar(); }
  else if (e.target.id === 'f-eq' || e.target.id === 'f-mu') { picker[e.target.id.slice(2)] = v; listar(); }
  else if (e.target.id === 'nome-rotina') { rascunho.nome = v; document.getElementById('salvar-rotina').disabled = !rotinaValida(); }
}
app.addEventListener('input', e => { if (e.target.tagName !== 'SELECT') campo(e); });

app.addEventListener('change', async e => {
  if (e.target.tagName === 'SELECT') campo(e);
  if (e.target.id === 'ex-progresso') return ir('progresso', { ex: e.target.value });
  if (e.target.id !== 'arquivo' || !e.target.files[0]) return;
  try {
    const dados = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(dados.treinos) || !dados.treinos.every(t => Array.isArray(t.exercicios))) throw 0;
    if (!confirm(`Substituir os dados atuais por ${dados.treinos.length} treinos do backup?`)) return;
    estado = migrar({ ...novo(), ...dados }, Date.now()); salvar(); ir('inicio');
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
document.addEventListener('visibilitychange', () => { if (!document.hidden) desenharCardio(true); });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
