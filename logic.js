// Regras puras (sem DOM), testadas em test.js.
import { EXERCICIOS } from './exercicios.js';

export { MUSCULOS, EQUIPAMENTOS, EXERCICIOS } from './exercicios.js';

export const DIA = 864e5;
export const RETENCAO_DIAS = 183; // ~6 meses
// Teclado do iPhone em pt-BR digita vírgula ("82,5").
export const num = v => +String(v ?? '').replace(',', '.') || 0;
export const fmt = n => (+n).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

// Símbolo da coluna SÉRIE; normal = '' (sem tipo, numerada). Drop saiu do menu em dez/2026: só para séries antigas.
export const TIPOS = { normal: '', aquecimento: 'W', feeder: 'F', falha: '0RM', rm1: '1RM', drop: 'D' };
export const novaSerie = (tipo = 'normal') => ({ kg: '', reps: '', feita: false, tipo });
// Aquecimento nunca entra em recorde/volume/músculos; série sem reps não conta.
const conta = s => s.feita && s.tipo !== 'aquecimento' && num(s.reps) > 0;
export const norm = s => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

// Só as normais recebem número: [W, F, 1, 2, 0RM].
export function rotulos(series) {
  let n = 0;
  return series.map(s => TIPOS[s.tipo] || String(++n));
}

const outro = nome => ({ nome, equipamento: 'Outro', musculo: 'Outro', secundarios: [] });
export function infoExercicio(nome, custom = []) {
  return custom.find(e => e.nome === nome) || EXERCICIOS.find(e => e.nome === nome) || outro(nome);
}

export const podar = (treinos, agora, dias = RETENCAO_DIAS) => treinos.filter(t => (t.fim || t.inicio) >= agora - dias * DIA);

// Nomes da lista antiga (v1/v2) que mudaram na base nova; o resto casa ignorando maiúsculas/acentos.
const ALIAS = {
  'agachamento livre': 'Agachamento Livre (Barra)', 'leg press': 'Leg Press 45° (Máquina)',
  'crucifixo (halteres)': 'Crucifixo Reto (Halteres)', 'crossover': 'Crossover Polia Alta (Cabo)',
  'elevacao lateral': 'Elevação Lateral (Halteres)', 'elevacao frontal': 'Elevação Frontal (Halteres)',
  'puxada frontal': 'Puxada Frontal (Cabo)', 'remada baixa': 'Remada Baixa (Cabo)',
  'remada unilateral (halter)': 'Remada Unilateral (Halteres)', 'rosca alternada': 'Rosca Alternada (Halteres)',
  'rosca martelo': 'Rosca Martelo (Halteres)', 'triceps pulley': 'Tríceps na Polia',
  'triceps frances': 'Tríceps Francês (Halteres)', 'mergulho': 'Tríceps na Paralela',
  'cadeira extensora': 'Cadeira Extensora (Máquina)', 'mesa flexora': 'Mesa Flexora (Máquina)',
  'stiff': 'Stiff (Barra)', 'levantamento terra': 'Levantamento Terra (Barra)',
  'elevacao pelvica': 'Elevação Pélvica (Barra)', 'abdominal': 'Abdominal Crunch',
};
const PELO_NOME = new Map(EXERCICIOS.map(e => [norm(e.nome), e.nome]));
export const renomear = n => ALIAS[norm(n)] || PELO_NOME.get(norm(n)) || n;

// Converte dados antigos (rotina com nº de séries, série sem tipo, custom como texto) sem perder nada.
export function migrar(e, agora) {
  const serie = s => ({ kg: '', reps: '', ...s, tipo: s.tipo || 'normal' });
  const exercicio = x => ({ ...x, nome: renomear(x.nome), series: (x.series || []).map(serie) });
  const treino = t => ({ ...t, exercicios: (t.exercicios || []).map(exercicio) });
  const rotinas = (e.rotinas || []).map(r => ({
    ...r,
    dias: [0, 1, 2, 3, 4, 5, 6].filter(d => r.dias?.includes?.(d)), // dias da semana, como em getDay(): 0 = domingo
    exercicios: (r.exercicios || []).map(x => typeof x.series === 'number'
      ? { ...x, nome: renomear(x.nome), series: Array.from({ length: x.series }, () => ({ kg: '', reps: '', tipo: 'normal' })) }
      : exercicio(x)),
  }));
  const todos = (e.treinos || []).map(treino);
  const atual = e.atual && treino(e.atual);
  const custom = (e.custom || []).map(c => typeof c === 'string' ? outro(c) : c)
    .filter(c => !PELO_NOME.has(norm(c.nome)) && !ALIAS[norm(c.nome)]);
  let recordes = null;
  if (e.recordes) {
    recordes = {};
    for (const [n, r] of Object.entries(e.recordes)) recordes[renomear(n)] = juntar(recordes[renomear(n)], r);
    // Refaz o 1RM pela melhor marca de cada carga: versões antigas somavam 3% nas séries de 1 rep.
    for (const [n, r] of Object.entries(recordes)) {
      const rms = Object.entries(r.repsPorKg || {}).map(([k, reps]) => umRM(+k, reps));
      if (rms.length) recordes[n] = { ...r, melhor1RM: Math.max(...rms) };
    }
  }
  // Nomes antigos que não estão no banco viram exercícios próprios (músculo "Outro").
  const conhecidos = new Set([...EXERCICIOS, ...custom].map(x => x.nome));
  for (const t of [...todos, ...rotinas, ...(atual ? [atual] : [])]) {
    for (const x of t.exercicios) if (!conhecidos.has(x.nome)) { conhecidos.add(x.nome); custom.push(outro(x.nome)); }
  }
  // Uma vez só: até dez/2026 nRecordes somava vários recordes do mesmo exercício.
  if (!e.umRecordePorExercicio) {
    let r = {};
    for (const t of todos) {
      const x = atualizarRecordes(r, t);
      r = x.recordes; t.nRecordes = Math.min(+t.nRecordes || 0, x.eventos.length);
    }
  }
  return {
    ...e, rotinas, custom, atual, umRecordePorExercicio: true,
    treinos: podar(todos, agora),
    recordes: recordes || recordesDoHistorico(todos), // do histórico inteiro, antes de podar
  };
}

export function treinoDaRotina(rotina, agora) {
  return {
    inicio: agora,
    rotina: rotina.nome,
    exercicios: rotina.exercicios.map(e => ({
      nome: e.nome, descanso: e.descanso, nota: e.nota,
      series: e.series.map(s => ({ ...novaSerie(s.tipo), kg: s.kg, reps: s.reps })),
    })),
  };
}

// Caminho inverso: exercícios e séries feitas de um treino viram o modelo de uma rotina.
export const exerciciosDoTreino = t => t.exercicios.map(e => ({
  nome: e.nome, descanso: e.descanso, nota: e.nota, series: e.series.map(s => ({ kg: s.kg, reps: s.reps, tipo: s.tipo })),
}));

export const umRM = (kg, reps) => reps === 1 ? kg : Math.round(kg * (1 + reps / 30) * 10) / 10; // Epley; 1 rep já é o próprio 1RM

// Melhores marcas de um exercício num treino (só séries feitas, sem aquecimento); null se nada conta.
export function marcas(ex) {
  const r = { maxKg: 0, repsPorKg: {}, melhorVolumeSerie: 0, melhor1RM: 0, melhorVolumeTreino: 0, maxReps: 0, repsTreino: 0 };
  let algum = false;
  for (const s of ex.series.filter(conta)) {
    const k = num(s.kg), n = num(s.reps);
    if (!n) continue;
    algum = true;
    r.maxKg = Math.max(r.maxKg, k);
    r.repsPorKg[k] = Math.max(r.repsPorKg[k] || 0, n);
    r.melhorVolumeSerie = Math.max(r.melhorVolumeSerie, k * n);
    r.melhor1RM = Math.max(r.melhor1RM, umRM(k, n));
    r.melhorVolumeTreino += k * n;
    r.maxReps = Math.max(r.maxReps, n);
    r.repsTreino += n;
  }
  return algum ? r : null;
}

const CAMPOS_KG = ['maxKg', 'melhor1RM', 'melhorVolumeSerie', 'melhorVolumeTreino'];
const CAMPOS_REPS = ['maxReps', 'repsTreino']; // recordes de peso corporal (sem kg)
const CAMPOS = [...CAMPOS_KG, ...CAMPOS_REPS];

const PRIORIDADE = ['maxKg', 'melhor1RM', 'maxReps', 'reps', 'melhorVolumeSerie', 'melhorVolumeTreino', 'repsTreino'];
// Eventos de recorde de `m` contra o recorde anterior `a`, do mais importante ao menos (sem anterior = primeira vez, não é recorde).
function comparar(nome, a, m) {
  if (!a || !m) return [];
  const campos = m.maxKg || a.maxKg ? CAMPOS_KG : CAMPOS_REPS; // kg vazio num exercício com carga não vira recorde de reps
  const ev = campos.filter(c => m[c] > (a[c] || 0)).map(c => ({ nome, tipo: c, valor: m[c] }));
  for (const [k, n] of Object.entries(m.repsPorKg)) {
    if (+k && a.repsPorKg[k] != null && n > a.repsPorKg[k]) ev.push({ nome, tipo: 'reps', kg: +k, valor: n });
  }
  return ev.sort((x, y) => PRIORIDADE.indexOf(x.tipo) - PRIORIDADE.indexOf(y.tipo) || y.kg - x.kg);
}

function juntar(a, m) {
  if (!a) return m;
  const r = { repsPorKg: { ...(a.repsPorKg || {}) } };
  for (const c of CAMPOS) r[c] = Math.max(a[c] || 0, m[c] || 0);
  for (const [k, n] of Object.entries(m.repsPorKg || {})) r.repsPorKg[k] = Math.max(r.repsPorKg[k] || 0, n);
  return r;
}

// Não altera `recordes`; devolve os novos recordes e no máximo um evento por exercício (o mais importante).
export function atualizarRecordes(recordes, treino) {
  const novo = { ...recordes }, eventos = [];
  for (const nome of new Set(treino.exercicios.map(e => e.nome))) { // o mesmo exercício em dois blocos conta junto
    const m = marcas({ series: treino.exercicios.filter(e => e.nome === nome).flatMap(e => e.series) });
    if (!m) continue;
    eventos.push(...comparar(nome, novo[nome], m).slice(0, 1));
    novo[nome] = juntar(novo[nome], m);
  }
  return { recordes: novo, eventos };
}

export const recordesDoHistorico = treinos => treinos.reduce((r, t) => atualizarRecordes(r, t).recordes, {});

// Durante o treino: a série [ei][si] (já marcada) bate carga máxima, reps naquele kg ou reps (peso corporal)?
// Compara com os recordes salvos + as outras séries feitas deste treino; nada é gravado aqui.
export function recordesDaSerie(recordes, treino, ei, si) {
  const ex = treino.exercicios[ei], s = ex.series[si];
  if (!recordes[ex.nome] || !conta(s)) return [];
  const sem = structuredClone(treino);
  sem.exercicios[ei].series[si].feita = false;
  const base = atualizarRecordes(recordes, sem).recordes;
  return comparar(ex.nome, base[ex.nome], marcas({ series: [s] }))
    .filter(e => ['maxKg', 'reps', 'maxReps'].includes(e.tipo)).slice(0, 1);
}

export function textoRecorde(e) {
  if (e.tipo === 'reps') return `${e.nome}: mais repetições com ${fmt(e.kg)} kg: ${e.valor}`;
  if (e.tipo === 'maxReps') return `${e.nome}: mais repetições numa série: ${e.valor}`;
  if (e.tipo === 'repsTreino') return `${e.nome}: mais repetições no treino: ${e.valor}`;
  const rotulo = { maxKg: 'maior carga', melhor1RM: 'melhor 1RM estimado', melhorVolumeSerie: 'maior volume numa série', melhorVolumeTreino: 'maior volume no treino' };
  return `Novo recorde: ${e.nome} ${fmt(e.valor)} kg (${rotulo[e.tipo]})`;
}

export function volume(treino) {
  return treino.exercicios.reduce((t, ex) => t + ex.series.reduce((v, s) => v + (conta(s) ? num(s.kg) * num(s.reps) : 0), 0), 0);
}

export function resumo(t) {
  const feitas = t.exercicios.flatMap(e => e.series.filter(conta));
  return {
    volume: volume(t),
    series: feitas.length,
    reps: feitas.reduce((r, s) => r + num(s.reps), 0),
    duracao: (t.fim || Date.now()) - t.inicio,
  };
}

// Última vez que o exercício foi feito, em qualquer rotina (Upper A e Upper B dividem o histórico).
export const exercicioAnterior = (treinos, nome) => treinos.findLast(t => t.exercicios.some(e => e.nome === nome))?.exercicios.find(e => e.nome === nome);
export const seriesAnteriores = (treinos, nome) => exercicioAnterior(treinos, nome)?.series || [];
// Coluna ANTERIOR: 1ª série de trabalho com a 1ª de trabalho, aquecimento com aquecimento (as rotinas podem ter aquecimentos diferentes).
export function parearAnteriores(series, anteriores) {
  const aq = s => s.tipo === 'aquecimento', n = { true: 0, false: 0 };
  return series.map(s => anteriores.filter(a => aq(a) === aq(s))[n[aq(s)]++]);
}

// Descanso automático não começa se a próxima série for drop set.
export const iniciaDescanso = (series, si) => series[si + 1]?.tipo !== 'drop';

// Por exercício, contra a última vez que foi feito: melhorou (carga máx., volume ou reps) ou não.
export function evolucao(anteriores, treino) {
  const melhorou = [], semEvolucao = [];
  const sinal = (n, u) => `${n > 0 ? '+' : '−'}${fmt(Math.abs(n))}${u}`;
  for (const ex of treino.exercicios) {
    const m = marcas(ex), antes = exercicioAnterior(anteriores, ex.nome), p = antes && marcas(antes);
    if (!m || !p) continue;
    const dk = m.maxKg - p.maxKg, dv = m.melhorVolumeTreino - p.melhorVolumeTreino, dr = m.repsTreino - p.repsTreino;
    const pesoCorporal = !m.maxKg && !p.maxKg;
    const partes = pesoCorporal
      ? [dr && `${sinal(dr, ' reps')} no total`]
      : [dk && `${sinal(dk, ' kg')} na carga máx.`, dv && `${sinal(dv, ' kg')} de volume`];
    const subiu = pesoCorporal ? dr > 0 : dk > 0 || dv > 0;
    (subiu ? melhorou : semEvolucao).push({ nome: ex.nome, texto: partes.filter(Boolean).join(', ') || 'igual à última vez' });
  }
  return { melhorou, semEvolucao };
}

export function inicioSemana(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (d.getDay() + 6) % 7); // segunda-feira
  return +d;
}

// `treinos` termina no treino recém-concluído. notificar = esta semana acabou de passar a anterior.
export function evolucaoSemanal(treinos, agora) {
  const ini = inicioSemana(agora), ini0 = inicioSemana(ini - 1);
  const soma = (lista, a, b) => lista.filter(t => t.inicio >= a && t.inicio < b)
    .reduce((r, t) => { const x = resumo(t); return { series: r.series + x.series, volume: r.volume + x.volume }; }, { series: 0, volume: 0 });
  const atual = soma(treinos, ini, Infinity), antes = soma(treinos.slice(0, -1), ini, Infinity), passada = soma(treinos, ini0, ini);
  const passou = k => passada.series > 0 && atual[k] > passada[k] && antes[k] <= passada[k];
  return { atual, passada, notificar: passou('series') || passou('volume') };
}

// Séries por grupo muscular: principal = 1, cada secundário = 0,5.
// residuais: cada série também vale 0,5 para os músculos secundários.
export function divisaoMuscular(treino, info, residuais = false) {
  const m = {};
  for (const ex of treino.exercicios) {
    const n = ex.series.filter(conta).length;
    if (!n) continue;
    const e = info(ex.nome);
    m[e.musculo] = (m[e.musculo] || 0) + n;
    if (residuais) for (const s of e.secundarios || []) m[s] = (m[s] || 0) + n / 2;
  }
  const total = Object.values(m).reduce((a, b) => a + b, 0);
  return Object.entries(m).map(([musculo, series]) => ({ musculo, series, pct: Math.round(series / total * 100) }))
    .sort((a, b) => b.series - a.series);
}

// Um item por semana com registro. treinos = só os com musculação; duracao (ms) inclui o cardio; cardio em minutos completos.
export function porSemana(treinos) {
  const m = new Map();
  for (const t of treinos) {
    const k = inicioSemana(t.inicio), r = resumo(t), a = m.get(k) || semanaVazia(k);
    m.set(k, {
      data: k, volume: a.volume + r.volume, reps: a.reps + r.reps, series: a.series + r.series,
      treinos: a.treinos + (t.exercicios.length ? 1 : 0), duracao: a.duracao + r.duracao, cardio: a.cardio + tempoCardio(t),
    });
  }
  return [...m.values()].sort((a, b) => a.data - b.data).map(s => ({ ...s, cardio: Math.floor(s.cardio / 60000) }));
}
export const semanaVazia = data => ({ data, volume: 0, reps: 0, series: 0, treinos: 0, duracao: 0, cardio: 0 });

// OMS 2020, adultos: mínimo por semana de atividade aeróbica moderada ou intensa (PMC7719906).
export const CARDIO_MIN = 150;

export function exerciciosFeitos(treinos) {
  return [...new Set(treinos.flatMap(t => t.exercicios.map(e => e.nome)))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

// Mais recente primeiro.
export const recentes = treinos => [...new Set(treinos.flatMap(t => t.exercicios.map(e => e.nome)).reverse())];

// Um ponto por treino que tem o exercício: carga máxima, volume, 1RM estimado e reps.
export function historicoExercicio(treinos, nome) {
  return treinos.flatMap(t => {
    const ex = t.exercicios.find(e => e.nome === nome), m = ex && marcas(ex);
    return m ? [{ data: t.inicio, carga: m.maxKg, volume: m.melhorVolumeTreino, rm: m.melhor1RM, reps: m.repsTreino }] : [];
  });
}

// Mantém só séries marcadas como feitas; null se não sobrou nada (nem série, nem cardio).
export function finalizar(treino, fim) {
  const exercicios = treino.exercicios
    .map(ex => ({ ...ex, series: ex.series.filter(s => s.feita) }))
    .filter(ex => ex.series.length);
  const cardio = treino.cardio || []; // cardio começado antes do treino estica o início: conta no tempo do treino
  return exercicios.length || cardio.length ? { ...treino, inicio: Math.min(treino.inicio, ...cardio.map(c => c.inicio)), fim, exercicios } : null;
}

export const TIPOS_CARDIO = ['Esteira', 'Corrida (rua)', 'Bicicleta'];
// Cardio em andamento { tipo, inicio } vira registro { tipo, inicio, fim }.
export const encerrarCardio = (c, fim) => ({ tipo: c.tipo, inicio: c.inicio, fim });
export const tempoCardio = t => (t.cardio || []).reduce((ms, c) => ms + c.fim - c.inicio, 0);
