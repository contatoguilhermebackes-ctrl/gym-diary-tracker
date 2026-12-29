// node test.js
import assert from 'node:assert/strict';
import {
  volume, seriesAnteriores, parearAnteriores, finalizar, encerrarCardio, tempoCardio, treinoDaRotina, exerciciosFeitos, historicoExercicio, rotulos, migrar,
  atualizarRecordes, recordesDaSerie, recordesDoHistorico, evolucaoSemanal, podar, divisaoMuscular, evolucao,
  iniciaDescanso, umRM, num, resumo, porSemana, inicioSemana, exerciciosDoTreino, DIA, renomear,
} from './logic.js';

const S = (kg, reps, tipo = 'normal', feita = true) => ({ kg, reps, tipo, feita });

// volume / finalizar
const t = {
  inicio: 0,
  exercicios: [
    { nome: 'Supino', series: [S('60', '10'), S('70', '8', 'normal', false), S('40', '10', 'aquecimento')] },
    { nome: 'Remada', series: [S('', '', 'normal', false)] },
  ],
};
assert.equal(volume(t), 600); // aquecimento e não feita ficam fora
assert.equal(num('82,5'), 82.5);
const f = finalizar(t, 100);
assert.equal(f.fim, 100);
assert.deepEqual(f.exercicios.map(e => e.nome), ['Supino']);
assert.equal(f.exercicios[0].series.length, 2);
assert.equal(finalizar({ exercicios: [{ nome: 'X', series: [{ feita: false }] }] }, 1), null);
assert.deepEqual(resumo(f), { volume: 600, series: 1, reps: 10, duracao: 100 });

// numeração por tipo
assert.deepEqual(rotulos([{ tipo: 'aquecimento' }, { tipo: 'normal' }, { tipo: 'normal' }, { tipo: 'falha' }, { tipo: 'drop' }, { tipo: 'normal' }, { tipo: 'feeder' }, { tipo: 'rm1' }]),
  ['W', '1', '2', '0RM', 'D', '3', 'F', '1RM']);
assert.equal(volume({ exercicios: [{ nome: 'X', series: [S('10', '10', 'feeder'), S('100', '1', 'rm1')] }] }), 200); // só aquecimento fica fora

// migração de dados antigos
const antigo = {
  treinos: [
    { inicio: 1000, fim: 2000, rotina: 'A', exercicios: [{ nome: 'Supino reto (barra)', series: [{ kg: '60', reps: '10', feita: true }] }] },
    { inicio: 200 * DIA, fim: 200 * DIA + 1, exercicios: [{ nome: 'Meu exercício', series: [{ kg: '10', reps: '5', feita: true }] }] },
  ],
  atual: { inicio: 5, exercicios: [{ nome: 'Leg press', series: [{ kg: '', reps: '', feita: false }] }] },
  custom: ['Meu exercício'],
  rotinas: [{ nome: 'A', exercicios: [{ nome: 'Supino reto (barra)', series: 3 }] }],
  descanso: 90,
};
const m = migrar(antigo, 201 * DIA);
assert.equal(m.rotinas[0].exercicios[0].series.length, 3);
assert.deepEqual(m.rotinas[0].exercicios[0].series[0], { kg: '', reps: '', tipo: 'normal' });
assert.equal(m.treinos.length, 1); // o de >6 meses saiu
assert.equal(m.treinos[0].exercicios[0].series[0].tipo, 'normal');
assert.equal(m.atual.exercicios[0].series[0].tipo, 'normal');
assert.equal(m.recordes['Supino Reto (Barra)'].maxKg, 60); // recorde do treino podado continua, já com o nome novo
assert.equal(m.custom[0].nome, 'Meu exercício');
assert.equal(m.custom[0].musculo, 'Outro');
assert.ok(!m.custom.some(c => c.nome === 'Supino reto (barra)')); // nome antigo vira o da base, sem duplicar
assert.deepEqual(migrar(m, 201 * DIA).rotinas, m.rotinas); // idempotente

// rotina → treino: séries independentes, valores e tipos do modelo
const r = treinoDaRotina({ nome: 'A', exercicios: [{ nome: 'Supino', descanso: 120, series: [{ kg: '50', reps: '8', tipo: 'aquecimento' }, { kg: '', reps: '', tipo: 'normal' }] }] }, 5);
assert.equal(r.rotina, 'A');
assert.equal(r.exercicios[0].descanso, 120);
assert.deepEqual(r.exercicios[0].series[0], { kg: '50', reps: '8', feita: false, tipo: 'aquecimento' });
r.exercicios[0].series[1].kg = '10';
assert.equal(treinoDaRotina({ nome: 'A', exercicios: [{ nome: 'S', series: [{ kg: '', reps: '' }] }] }, 0).exercicios[0].series[0].kg, '');

// ANTERIOR: mesma rotina primeiro, senão qualquer treino
const hist = [
  { rotina: 'A', exercicios: [{ nome: 'Supino', series: [S('70', '8')] }] },
  { rotina: 'B', exercicios: [{ nome: 'Supino', series: [S('80', '5')] }] },
];
assert.equal(seriesAnteriores(hist, 'Supino')[0].kg, '80'); // a mais recente, de qualquer rotina
{ // Upper A com aquecimento, Upper B sem: carga de trabalho não se mistura com a de aquecimento
  const a = [S('40', '12', 'aquecimento'), S('80', '8'), S('85', '6', 'falha')];
  assert.deepEqual(parearAnteriores([S('', ''), S('', '', 'feeder'), S('', '')], a).map(s => s?.kg), ['80', '85', undefined]);
  assert.deepEqual(parearAnteriores([S('', '', 'aquecimento'), S('', '', 'aquecimento'), S('', '')], a).map(s => s?.kg), ['40', undefined, '80']);
}
assert.equal(seriesAnteriores(hist, 'Remada').length, 0);
assert.deepEqual(exerciciosFeitos(hist), ['Supino']);

// descanso não inicia antes de drop set
assert.equal(iniciaDescanso([{ tipo: 'normal' }, { tipo: 'drop' }], 0), false);
assert.equal(iniciaDescanso([{ tipo: 'normal' }, { tipo: 'normal' }], 0), true);
assert.equal(iniciaDescanso([{ tipo: 'normal' }], 0), true);

// recordes
const base = recordesDoHistorico([{ exercicios: [{ nome: 'Supino', series: [S('80', '5'), S('60', '10')] }] }]);
assert.equal(base.Supino.maxKg, 80);
assert.deepEqual(base.Supino.repsPorKg, { 60: 10, 80: 5 });
assert.equal(base.Supino.melhor1RM, 93.3);
assert.equal(base.Supino.melhorVolumeTreino, 1000);
// primeira vez de um exercício não é recorde
assert.deepEqual(atualizarRecordes({}, { exercicios: [{ nome: 'Novo', series: [S('10', '10')] }] }).eventos, []);
// aquecimento pesado não conta
assert.deepEqual(atualizarRecordes(base, { exercicios: [{ nome: 'Supino', series: [S('100', '5', 'aquecimento')] }] }).eventos, []);
// mais reps no mesmo kg
const ev = atualizarRecordes(base, { exercicios: [{ nome: 'Supino', series: [S('60', '12')] }] }).eventos;
assert.ok(ev.some(e => e.tipo === 'reps' && e.kg === 60 && e.valor === 12));
assert.ok(!ev.some(e => e.tipo === 'maxKg'));
const rec = atualizarRecordes(base, { exercicios: [{ nome: 'Supino', series: [S('82,5', '3')] }] });
assert.ok(rec.eventos.some(e => e.tipo === 'maxKg' && e.valor === 82.5));
assert.equal(rec.recordes.Supino.maxKg, 82.5);
assert.equal(rec.recordes.Supino.repsPorKg[60], 10); // não perde o resto
assert.equal(base.Supino.maxKg, 80); // não muta

// ao vivo: série marcada bate recorde; segunda igual no mesmo treino não; desmarcar não grava nada
const vivo = { exercicios: [{ nome: 'Supino', series: [S('85', '3'), S('85', '3', 'normal', false), S('90', '1', 'aquecimento')] }] };
assert.deepEqual(recordesDaSerie(base, vivo, 0, 0).map(e => e.tipo), ['maxKg']);
vivo.exercicios[0].series[1].feita = true;
assert.deepEqual(recordesDaSerie(base, vivo, 0, 1), []); // igual à série anterior do mesmo treino
assert.deepEqual(recordesDaSerie(base, vivo, 0, 2), []); // aquecimento
const vivo2 = structuredClone(vivo); vivo2.exercicios[0].series[0].feita = false;
assert.deepEqual(recordesDaSerie(base, vivo2, 0, 0), []); // desmarcada
assert.equal(base.Supino.maxKg, 80); // nada gravado
assert.equal(atualizarRecordes(base, finalizar(vivo2, 1)).recordes.Supino.maxKg, 85); // só a outra série feita conta

// um recorde por exercício no treino, mesmo batendo tudo, em várias séries ou em dois blocos
{
  const t = { exercicios: [{ nome: 'Supino', series: [S('85', '8'), S('90', '6'), S('60', '15')] }, { nome: 'Supino', series: [S('95', '5')] }, { nome: 'Novo', series: [S('10', '5')] }, { nome: 'Novo', series: [S('20', '5')] }] };
  const { eventos, recordes } = atualizarRecordes(base, t);
  assert.deepEqual(eventos.map(e => [e.nome, e.tipo, e.valor]), [['Supino', 'maxKg', 95]]);
  assert.equal(recordes.Supino.repsPorKg[60], 15); // os outros continuam gravados
  // contagem antiga inflada é corrigida uma vez; a nova não muda mais
  const h = [{ inicio: 1, fim: 1, nRecordes: 0, exercicios: [{ nome: 'Supino', series: [S('80', '5')] }] }, { inicio: 2, fim: 2, nRecordes: 20, ...t }];
  const m = migrar({ treinos: h }, 3);
  assert.deepEqual(m.treinos.map(x => x.nRecordes), [0, 1]);
  assert.equal(migrar({ ...m, treinos: [m.treinos[1]] }, 3).treinos[0].nRecordes, 1);
}
assert.deepEqual(migrar({ rotinas: [{ nome: 'A', dias: [4, 1, 9, 'x'] }, { nome: 'B' }] }, 0).rotinas.map(r => r.dias), [[1, 4], []]);

// peso corporal: recordes de reps
const bc = recordesDoHistorico([{ exercicios: [{ nome: 'Barra Fixa', series: [S('', '8'), S('', '6')] }] }]);
const evBc = atualizarRecordes(bc, { exercicios: [{ nome: 'Barra Fixa', series: [S('', '9'), S('', '6')] }] }).eventos.map(e => e.tipo);
assert.deepEqual(evBc, ['maxReps']); // bateu também o total de reps, mas conta um só
assert.deepEqual(recordesDaSerie(bc, { exercicios: [{ nome: 'Barra Fixa', series: [S('', '10')] }] }, 0, 0).map(e => e.tipo), ['maxReps']);

// evolução por exercício
const ev2 = evolucao([{ exercicios: [{ nome: 'Supino', series: [S('60', '10')] }, { nome: 'Remada', series: [S('50', '10')] }] }],
  { exercicios: [{ nome: 'Supino', series: [S('60', '11')] }, { nome: 'Remada', series: [S('50', '9')] }, { nome: 'Novo', series: [S('1', '1')] }] });
assert.deepEqual(ev2.melhorou.map(e => e.nome), ['Supino']);
assert.deepEqual(ev2.semEvolucao.map(e => e.nome), ['Remada']);

// semana (segunda a domingo); notifica só ao passar a semana anterior
const qua = +new Date(2026, 11, 16, 10), segPassada = +new Date(2026, 11, 7, 10), dom = +new Date(2026, 11, 13, 22);
const w = (inicio, n) => ({ inicio, exercicios: [{ nome: 'X', series: Array.from({ length: n }, () => S('10', '10')) }] });
const s1 = evolucaoSemanal([w(segPassada, 3), w(dom, 2), w(qua, 6)], qua);
assert.deepEqual(s1.passada, { series: 5, volume: 500 });
assert.deepEqual(s1.atual, { series: 6, volume: 600 });
assert.equal(s1.notificar, true);
assert.equal(evolucaoSemanal([w(segPassada, 5), w(qua, 6), w(qua + 1, 1)], qua).notificar, false); // já tinha passado
assert.equal(evolucaoSemanal([w(qua, 6)], qua).notificar, false); // sem semana anterior
assert.equal(porSemana([w(segPassada, 3), w(dom, 2), w(qua, 6)]).length, 2);

// retenção de ~6 meses
const agora = 200 * DIA;
assert.deepEqual(podar([{ inicio: 5 * DIA, fim: 5 * DIA }, { inicio: 50 * DIA, fim: 50 * DIA }], agora).map(x => x.inicio), [50 * DIA]);

// boneco: todo músculo da lista tem desenho (nos dois sexos) e existe no banco
{
  const { CORPOS, GRUPOS, corpoSvg } = await import('./corpo.js'), { MUSCULOS } = await import('./exercicios.js');
  const lista = GRUPOS.flatMap(([, ms]) => ms.map(([, m]) => m));
  for (const sexo of ['M', 'F']) {
    assert.deepEqual([...new Set(CORPOS[sexo].flatMap(l => Object.keys(l.musculos)))].sort(), [...lista].sort());
    assert.doesNotMatch(corpoSvg(() => 1, sexo), /NaN|undefined/);
  }
  assert.ok(lista.every(m => MUSCULOS.includes(m)));
}

// divisão muscular: principal 1; secundário 0,5 só com residuais; aquecimento fora
const info = nome => ({ Supino: { musculo: 'Peito', secundarios: ['Tríceps', 'Ombros'] }, Rosca: { musculo: 'Bíceps', secundarios: [] } })[nome];
const treinoDm = { exercicios: [
  { nome: 'Supino', series: [S('60', '10'), S('60', '10'), S('20', '10', 'aquecimento')] },
  { nome: 'Rosca', series: [S('10', '10')] },
] };
assert.deepEqual(divisaoMuscular(treinoDm, info), [{ musculo: 'Peito', series: 2, pct: 67 }, { musculo: 'Bíceps', series: 1, pct: 33 }]);
const dm = divisaoMuscular(treinoDm, info, true);
assert.deepEqual(dm, [
  { musculo: 'Peito', series: 2, pct: 40 },
  { musculo: 'Tríceps', series: 1, pct: 20 },
  { musculo: 'Ombros', series: 1, pct: 20 },
  { musculo: 'Bíceps', series: 1, pct: 20 },
]);

const h = historicoExercicio([{ inicio: 1, exercicios: [{ nome: 'Supino', series: [S('60', '10'), S('70', '5')] }] }], 'Supino');
assert.deepEqual(h[0], { data: 1, carga: 70, volume: 950, rm: 81.7, reps: 15 });

// revisão: nomes antigos vão para a base nova e levam recordes junto
assert.equal(renomear('Leg press'), 'Leg Press 45° (Máquina)');
assert.equal(renomear('Supino reto (barra)'), 'Supino Reto (Barra)');
assert.equal(renomear('Meu exercício'), 'Meu exercício');
{
  const agora = Date.now();
  const m = migrar({ treinos: [{ inicio: agora, exercicios: [{ nome: 'Leg press', series: [S('100', '10')] }] }],
    atual: null, custom: ['Leg press'], rotinas: [{ nome: 'A', exercicios: [{ nome: 'Leg press', series: 3 }] }] }, agora);
  assert.equal(m.treinos[0].exercicios[0].nome, 'Leg Press 45° (Máquina)');
  assert.equal(m.rotinas[0].exercicios[0].nome, 'Leg Press 45° (Máquina)');
  assert.equal(m.recordes['Leg Press 45° (Máquina)'].maxKg, 100);
  assert.deepEqual(m.custom, []); // não duplica na lista
  const m2 = migrar({ treinos: [], atual: null, custom: null, rotinas: [{ nome: 'B' }], recordes: { 'Leg press': { maxKg: 90, repsPorKg: { 90: 8 } } } }, agora);
  assert.equal(m2.recordes['Leg Press 45° (Máquina)'].maxKg, 90);
}
// kg vazio num exercício com carga não vira recorde de reps; série sem reps não conta
{
  const rec = recordesDoHistorico([{ inicio: 0, exercicios: [{ nome: 'Supino', series: [S('80', '8')] }] }]);
  const { eventos } = atualizarRecordes(rec, { exercicios: [{ nome: 'Supino', series: [S('', '12')] }] });
  assert.equal(eventos.filter(e => e.tipo === 'maxReps' || e.tipo === 'repsTreino').length, 0);
  assert.equal(resumo({ inicio: 0, fim: 1, exercicios: [{ nome: 'X', series: [S('50', '')] }] }).series, 0);
}

// 1RM: 7 reps com 80 kg; 1 rep é o próprio peso; recorde antigo inflado é corrigido ao carregar
assert.equal(umRM(80, 7), 98.7);
assert.equal(umRM(100, 1), 100);
assert.equal(migrar({ recordes: { X: { maxKg: 100, repsPorKg: { 100: 1, 80: 7 }, melhor1RM: 103.3 } } }, 0).recordes.X.melhor1RM, 100);

// treino do histórico vira rotina e volta igual ao começar
{
  const ex = [{ nome: 'X', descanso: 60, nota: 'n', series: [{ kg: '20', reps: '12', tipo: 'aquecimento', feita: true }, { kg: '80', reps: '8', tipo: 'falha', feita: true }] }];
  const rot = exerciciosDoTreino({ exercicios: ex });
  assert.deepEqual(rot, [{ nome: 'X', descanso: 60, nota: 'n', series: [{ kg: '20', reps: '12', tipo: 'aquecimento' }, { kg: '80', reps: '8', tipo: 'falha' }] }]);
  assert.deepEqual(treinoDaRotina({ nome: 'A', exercicios: rot }, 1).exercicios[0].series.map(s => [s.kg, s.feita]), [['20', false], ['80', false]]);
}

// cardio: treino só com cardio é salvo; tempo somado
{
  const t = { inicio: 0, exercicios: [{ nome: 'X', series: [{ feita: false }] }], cardio: [encerrarCardio({ tipo: 'Esteira', inicio: 10 }, 70)] };
  const f = finalizar(t, 100);
  assert.deepEqual(f.exercicios, []);
  assert.equal(tempoCardio(f), 60);
  assert.equal(finalizar({ inicio: 50, exercicios: [], cardio: [encerrarCardio({ tipo: 'Bicicleta', inicio: 20 }, 40)] }, 90).inicio, 20);
  assert.equal(tempoCardio({ exercicios: [] }), 0);
  // relatório semanal: soma cardio de treinos e avulso em minutos; semana vira na segunda
  const MIN = 60000, seg = +new Date(2026, 11, 21, 8), dom = +new Date(2026, 11, 20, 22);
  const c = (ini, min, exercicios = []) => ({ inicio: ini, fim: ini + min * MIN, exercicios, cardio: [encerrarCardio({ tipo: 'Esteira', inicio: ini }, ini + min * MIN)] });
  const sem = porSemana([c(dom, 40), c(seg, 30.6), c(seg + 2 * DIA, 90.6, [{ nome: 'X', series: [] }])]);
  assert.deepEqual(sem.map(s => [s.data, s.cardio, s.treinos]), [[inicioSemana(dom), 40, 0], [inicioSemana(seg), 121, 1]]);
}

// dieta: metas (contas conferidas à mão, ver dieta.js) e diário
{
  const { tmb, metas, chaveDia, somaDia, totais, recentesAlimentos, migrarDieta } = await import('./dieta.js');
  const homem = { sexo: 'M', idade: 30, peso: 80, altura: 180 };
  const mulher = { sexo: 'F', idade: 25, peso: 60, altura: 165 };

  // Mifflin: 10·80 + 6.25·180 − 5·30 + 5 = 1780
  assert.equal(tmb(homem), 1780);
  // 10·60 + 6.25·165 − 5·25 − 161 = 1345.25
  assert.equal(tmb(mulher), 1345.25);
  // Katch-McArdle: 370 + 21.6·(80·0.85 = 68) = 1838.8
  assert.ok(Math.abs(tmb({ ...homem, gordura: 15 }) - 1838.8) < 1e-9);

  // 1780·1.55 = 2759; p 1.8·80 = 144; g 2759·0.25/9 = 76.6 → 77; c (2759−576−693)/4 = 372.5 → 373
  assert.deepEqual(metas({ ...homem, atividade: 'moderado', objetivo: 'manter' }),
    { tmb: 1780, gasto: 2759, kcal: 2759, p: 144, c: 373, g: 77 });
  // 2759·0.8 = 2207.2 → 2207; p 176; g 61; c (2207−704−549)/4 = 238.5 → 239
  assert.deepEqual(metas({ ...homem, atividade: 'moderado', objetivo: 'perder' }),
    { tmb: 1780, gasto: 2759, kcal: 2207, p: 176, c: 239, g: 61 });
  // 2759·1.1 = 3034.9 → 3035
  assert.equal(metas({ ...homem, atividade: 'moderado', objetivo: 'ganhar' }).kcal, 3035);
  // Piso na TMB: 1345.25·1.2·0.8 = 1291 < TMB → 1345
  assert.equal(metas({ ...mulher, atividade: 'sedentario', objetivo: 'perder' }).kcal, 1345);

  assert.throws(() => tmb({ ...homem, idade: 15 }), RangeError);
  assert.throws(() => tmb({ ...homem, sexo: 'X' }), RangeError);
  assert.throws(() => tmb({ ...homem, peso: NaN }), RangeError);
  assert.throws(() => metas({ ...homem, atividade: 'x', objetivo: 'manter' }), RangeError);
  const { deGramas, paraGramas } = await import('./dieta.js'), ctx = { kcal: 2000, peso: 80 };
  assert.equal(deGramas(150, 'p', 'pct', ctx), 30); // 150 g × 4 = 600 kcal = 30% de 2000
  assert.equal(deGramas(60, 'g', 'pct', ctx), 27); // 60 × 9 = 540
  assert.equal(deGramas(160, 'p', 'gkg', ctx), 2);
  assert.equal(paraGramas(2.2, 'p', 'gkg', ctx), 176);
  assert.equal(paraGramas(25, 'g', 'pct', { kcal: 1800, peso: 0 }), 50);
  assert.equal(paraGramas(50, 'c', 'g', ctx), 50);
  assert.equal(deGramas(100, 'p', 'gkg', { kcal: 2000, peso: 0 }), 0); // sem peso não divide por zero
  assert.equal(somaDia('2026-12-31', 1), '2027-01-01');
  assert.equal(somaDia('2026-03-01', -1), '2026-02-28');
  const arroz = { nome: 'Arroz', gramas: 150, kcal: 128, p: 2.5, c: 28.1, g: 0.2 }, ovo = { nome: 'Ovo', gramas: '50', kcal: 146, p: 13.3, c: 0.6, g: 9.5 };
  const tt = totais([arroz, ovo]);
  assert.equal(Math.round(tt.kcal), 265); // 192 + 73
  assert.ok(Math.abs(tt.p - (3.75 + 6.65)) < 1e-9);
  assert.deepEqual(recentesAlimentos({ '2026-12-01': [arroz, ovo], '2026-12-02': [arroz] }), ['Arroz', 'Ovo']);
  const agora = new Date(2026, 11, 21).getTime();
  const md = migrarDieta({ metas: { kcal: 2000 }, dias: { '2026-01-01': [arroz], '2026-12-20': [ovo], '2026-12-19': [] } }, agora);
  assert.deepEqual(Object.keys(md.dias), ['2026-12-20']); // mais de 6 meses e dia vazio saem
  assert.equal(md.metas.kcal, 2000);
  assert.deepEqual(migrarDieta({ alimentos: null, dias: { lixo: [arroz] } }, agora).alimentos, []);
  assert.deepEqual(migrarDieta({ dias: { lixo: [arroz] } }, agora).dias, {});
  assert.deepEqual(migrarDieta(undefined, agora), { perfil: null, metas: null, alimentos: [], favoritos: [], dias: {} });
  assert.equal(chaveDia(new Date(2026, 0, 5, 23, 59).getTime()), '2026-01-05');
  // banco de alimentos: nomes únicos, números válidos
  const { ALIMENTOS } = await import('./alimentos.js');
  assert.equal(new Set(ALIMENTOS.map(a => a.nome)).size, ALIMENTOS.length);
  for (const a of ALIMENTOS) for (const k of ['kcal', 'p', 'c', 'g']) assert.ok(Number.isFinite(a[k]) && a[k] >= 0, a.nome);
}

console.log('ok');
