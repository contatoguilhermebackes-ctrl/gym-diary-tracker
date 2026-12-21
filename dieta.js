// Dieta: metas (TMB, gasto diário, macros) e diário por dia/refeição. Regras puras, testadas em test.js.
// Metas são estimativas, não orientação médica.
// Mifflin-St Jeor 1990 (PMID 2305711), Katch-McArdle (370 + 21.6·MLG),
// proteína ISSN 2017 (PMID 28642676) / Morton 2018 (PMID 28698222),
// déficit/gordura Helms 2014 (PMC4033492), superávit Iraki 2019 (PMID 31247944).

import { num, DIA, RETENCAO_DIAS } from './logic.js';

export const AVISO = 'Estimativa baseada em fórmulas populacionais. Não substitui orientação de nutricionista ou médico.';

// Fatores clássicos (convencionais, não medidos): ajuste pelo peso real após 2–3 semanas.
export const ATIVIDADES = [
  { id: 'sedentario', nome: 'Sedentário', descricao: 'Pouco ou nenhum exercício, trabalho sentado', fator: 1.2 },
  { id: 'leve', nome: 'Levemente ativo', descricao: 'Exercício leve 1–3 dias por semana', fator: 1.375 },
  { id: 'moderado', nome: 'Moderadamente ativo', descricao: 'Treino 3–5 dias por semana', fator: 1.55 },
  { id: 'ativo', nome: 'Muito ativo', descricao: 'Treino intenso 6–7 dias por semana', fator: 1.725 },
  { id: 'extremo', nome: 'Extremamente ativo', descricao: 'Treino 2x por dia ou trabalho físico pesado', fator: 1.9 },
];

// ajuste = fração sobre o gasto; proteina = g/kg de peso corporal.
export const OBJETIVOS = [
  { id: 'perder', nome: 'Perder gordura', ajuste: -0.2, proteina: 2.2 },
  { id: 'manter', nome: 'Manter', ajuste: 0, proteina: 1.8 },
  { id: 'ganhar', nome: 'Ganhar massa', ajuste: 0.1, proteina: 1.8 },
];

const GORDURA_KCAL = 0.25; // 25% das kcal em gordura (Helms: 15–30%; AMDR: 20–35%)

function faixa(nome, v, min, max) {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max)
    throw new RangeError(`${nome} deve estar entre ${min} e ${max}`);
}

function validar({ sexo, idade, peso, altura, gordura }) {
  if (sexo !== 'M' && sexo !== 'F') throw new RangeError("sexo deve ser 'M' ou 'F'");
  faixa('idade', idade, 18, 80); // equação derivada em adultos de 19–78 anos
  faixa('peso', peso, 30, 300);
  faixa('altura', altura, 120, 230);
  if (gordura != null) faixa('gordura', gordura, 3, 60);
}

// kcal/dia, sem arredondar. peso kg, altura cm, idade anos, gordura %.
export function tmb(p) {
  validar(p);
  const { sexo, idade, peso, altura, gordura } = p;
  if (gordura != null) return 370 + 21.6 * peso * (1 - gordura / 100);
  return 10 * peso + 6.25 * altura - 5 * idade + (sexo === 'M' ? 5 : -161);
}

// perfil = { sexo, idade, peso, altura, gordura?, atividade: id, objetivo: id }
export function metas(perfil) {
  const atv = ATIVIDADES.find((a) => a.id === perfil.atividade);
  const obj = OBJETIVOS.find((o) => o.id === perfil.objetivo);
  if (!atv) throw new RangeError('atividade inválida');
  if (!obj) throw new RangeError('objetivo inválido');
  const base = tmb(perfil);
  const gasto = base * atv.fator;
  // Heurística de segurança: nunca prescrever abaixo da TMB.
  const kcal = Math.round(Math.max(gasto * (1 + obj.ajuste), base));
  const p = Math.round(obj.proteina * perfil.peso);
  const g = Math.round((kcal * GORDURA_KCAL) / 9);
  const c = Math.max(0, Math.round((kcal - 4 * p - 9 * g) / 4));
  return { tmb: Math.round(base), gasto: Math.round(gasto), kcal, p, c, g };
}

// Macros na unidade escolhida nas metas: 'g' (gramas), 'gkg' (g por kg de peso) ou 'pct' (% das calorias).
export const KCAL_G = { p: 4, c: 4, g: 9 };
export const deGramas = (gr, k, modo, { kcal, peso }) =>
  modo === 'pct' ? (kcal ? gr * KCAL_G[k] / kcal * 100 : 0) : modo === 'gkg' ? (peso ? gr / peso : 0) : gr;
export const paraGramas = (v, k, modo, { kcal, peso }) => modo === 'pct' ? v / 100 * kcal / KCAL_G[k] : modo === 'gkg' ? v * peso : v;

// --- Diário (dias, refeições, totais) ---
export const REFEICOES = ['Café da manhã', 'Almoço', 'Lanche', 'Jantar', 'Ceia'];
const p2 = n => String(n).padStart(2, '0');
// Chave do dia no fuso do aparelho: 'AAAA-MM-DD' (ordena como texto).
export const chaveDia = ms => { const d = new Date(ms); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
export const msDia = k => { const [a, m, d] = k.split('-').map(Number); return +new Date(a, m - 1, d); };
export const somaDia = (k, n) => { const [a, m, d] = k.split('-').map(Number); return chaveDia(+new Date(a, m - 1, d + n)); };
// Item guarda os valores por 100 g do alimento no momento em que foi anotado.
export const nutrientes = x => { const f = num(x.gramas) / 100; return { kcal: x.kcal * f, p: x.p * f, c: x.c * f, g: x.g * f }; };
export const totais = itens => itens.reduce((t, x) => { const n = nutrientes(x); for (const k in t) t[k] += n[k]; return t; }, { kcal: 0, p: 0, c: 0, g: 0 });
// Mais recente primeiro.
export const recentesAlimentos = dias => [...new Set(Object.keys(dias).sort().flatMap(k => dias[k].map(x => x.nome)).reverse())];
// Garante o formato e apaga dias mais antigos que a retenção do histórico.
export function migrarDieta(d, agora) {
  const lim = chaveDia(agora - RETENCAO_DIAS * DIA), dias = {};
  for (const [k, v] of Object.entries(d?.dias || {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && k >= lim && Array.isArray(v) && v.length) dias[k] = v;
  return { perfil: null, metas: null, ...d, alimentos: Array.isArray(d?.alimentos) ? d.alimentos : [],
    favoritos: Array.isArray(d?.favoritos) ? d.favoritos : [], dias }; // backup corrompido não quebra a tela
}
