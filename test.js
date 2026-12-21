// node test.js
import assert from 'node:assert/strict';
import {
  volume, seriesAnteriores, finalizar, encerrarCardio, tempoCardio, treinoDaRotina, exerciciosFeitos, historicoExercicio, rotulos, migrar,
  atualizarRecordes, recordesDaSerie, recordesDoHistorico, evolucaoSemanal, podar, divisaoMuscular, evolucao,
  iniciaDescanso, num, resumo, porSemana, DIA, renomear,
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
assert.deepEqual(rotulos([{ tipo: 'aquecimento' }, { tipo: 'normal' }, { tipo: 'normal' }, { tipo: 'falha' }, { tipo: 'drop' }, { tipo: 'normal' }]),
  ['W', '1', '2', 'F', 'D', '3']);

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
assert.equal(seriesAnteriores(hist, 'Supino', 'A')[0].kg, '70');
assert.equal(seriesAnteriores(hist, 'Supino', 'C')[0].kg, '80');
assert.equal(seriesAnteriores(hist, 'Supino')[0].kg, '80');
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

// peso corporal: recordes de reps
const bc = recordesDoHistorico([{ exercicios: [{ nome: 'Barra Fixa', series: [S('', '8'), S('', '6')] }] }]);
const evBc = atualizarRecordes(bc, { exercicios: [{ nome: 'Barra Fixa', series: [S('', '9'), S('', '6')] }] }).eventos.map(e => e.tipo);
assert.deepEqual(evBc.sort(), ['maxReps', 'repsTreino']);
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

// divisão muscular: principal 1, secundário 0,5; aquecimento fora
const info = nome => ({ Supino: { musculo: 'Peito', secundarios: ['Tríceps', 'Ombros'] }, Rosca: { musculo: 'Bíceps', secundarios: [] } })[nome];
const dm = divisaoMuscular({ exercicios: [
  { nome: 'Supino', series: [S('60', '10'), S('60', '10'), S('20', '10', 'aquecimento')] },
  { nome: 'Rosca', series: [S('10', '10')] },
] }, info);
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

// cardio: treino só com cardio é salvo; tempo somado
{
  const t = { inicio: 0, exercicios: [{ nome: 'X', series: [{ feita: false }] }], cardio: [encerrarCardio({ tipo: 'Esteira', inicio: 10 }, 70)] };
  const f = finalizar(t, 100);
  assert.deepEqual(f.exercicios, []);
  assert.equal(tempoCardio(f), 60);
  assert.equal(finalizar({ inicio: 50, exercicios: [], cardio: [encerrarCardio({ tipo: 'Bicicleta', inicio: 20 }, 40)] }, 90).inicio, 20);
  assert.equal(tempoCardio({ exercicios: [] }), 0);
}

console.log('ok');
