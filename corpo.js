// Boneco de frente e de costas (desenho próprio). Só a metade direita é desenhada (x = 0 é o meio do corpo); a outra é espelhada.
const SILHUETA = 'M-.5,4L0,4C12,4 18,14 17,28C16,40 11,46 10,50L10,57C18,64 34,65 44,70C54,75 58,88 58,100C59,115 63,126 65,140C69,156 74,182 76,207C80,214 80,229 75,239C71,241 68,236 67,227C65,220 65,214 64,210C59,190 53,173 50,157C46,141 43,125 41,109C39,126 34,141 31,158C30,172 37,184 39,200C42,225 37,262 32,288C35,305 35,322 31,340C27,358 23,368 22,380C25,387 27,393 23,395L9,395C8,388 9,380 9,372C7,350 4,330 7,310C8,300 8,292 7,284C5,262 3,240 2,213L-.5,211Z';
const BRACO = 'M45,101C51,106 56,109 58,115C62,127 63,137 62,147C59,152 54,152 52,148C48,134 45,118 45,101Z';
const ANTEBRACO = 'M52,155C56,158 61,156 64,151C69,166 73,186 74,204C72,208 69,208 67,206C62,188 55,172 52,155Z';

export const FRENTE = {
  'Trapézio': 'M9,53C13,61 22,64 36,67C27,70 16,71 9,70Z',
  'Ombros': 'M38,69C51,71 58,83 58,99C58,106 55,108 52,105C48,96 42,88 36,82C34,76 35,71 38,69Z',
  'Peito': 'M1.5,75C12,71 26,71 33,75C34,83 39,90 43,97C41,109 28,115 16,113C8,112 2,108 1.5,102Z',
  'Bíceps': BRACO,
  'Antebraço': ANTEBRACO,
  'Abdômen': 'M1.5,118L13,118Q15,118 15,121L15,130Q15,132 13,132L1.5,132ZM1.5,135L13,135Q15,135 15,137L15,147Q15,149 13,149L1.5,149ZM1.5,152L13,152Q15,152 15,154L15,164Q15,166 13,166L1.5,166ZM1.5,169L15,169C15,182 10,196 1.5,206ZM18,119C26,119 34,114 38,112C36,128 31,143 28,157C28,167 31,177 34,186C27,184 20,177 18,168Z',
  'Adutores': 'M3,214C10,212 20,206 27,198C18,211 13,222 12,234C11,244 10,250 8,256C6,240 4,226 3,214Z',
  'Quadríceps': 'M30,196C24,204 17,214 16,230C15,248 18,262 22,273C26,262 29,236 32,206ZM36,196C40,214 38,248 32,278C28,280 25,274 26,264C29,240 32,218 36,196ZM13,238C11,252 8,268 11,280C16,285 21,281 20,275C17,265 14,252 13,238Z',
  'Panturrilha': 'M31,300C35,318 32,338 27,354C25,338 27,318 31,300ZM9,302C5,322 8,342 11,356C14,340 13,318 9,302Z',
};
export const COSTAS = {
  'Trapézio': 'M1,50L9,52C13,61 24,65 37,68C26,74 14,79 9,92C6,102 3,112 1,120Z',
  'Ombros': 'M40,69C51,72 58,84 58,99C56,104 52,102 48,96C42,89 35,84 30,78C34,74 37,71 40,69Z',
  'Costas superiores': 'M27,80C36,87 43,94 42,102C34,107 22,106 11,101C11,92 17,84 27,80Z',
  'Dorsais': 'M10,105C20,110 34,111 41,107C40,125 34,142 29,155C20,152 10,141 4,125C6,118 8,112 10,105Z',
  'Lombar': 'M1.5,128C8,143 16,153 28,159C28,164 28,168 29,172C20,173 10,176 1.5,185Z',
  'Tríceps': BRACO,
  'Antebraço': ANTEBRACO,
  'Abdutores': 'M22,175C30,174 35,180 38,196C33,188 28,183 20,180Z',
  'Glúteos': 'M1.5,190C8,181 24,181 32,189C38,197 39,206 35,214C26,222 10,223 2,216Z',
  'Posteriores': 'M35,219C39,240 36,264 31,287C26,282 22,264 22,246C22,234 26,224 35,219ZM4,222C10,226 16,226 21,225C18,244 19,264 16,285C11,284 9,270 7,258C6,244 4,234 4,222Z',
  'Panturrilha': 'M21,298C28,295 33,304 34,316C34,330 30,342 25,352C20,340 19,316 21,298ZM18,298C19,316 19,336 16,352C11,344 6,330 6,316C7,304 12,296 18,298Z',
};

// Lista embaixo do boneco: [título, [[rótulo, músculo do banco, só aparece se treinado]]].
export const GRUPOS = [
  ['Tronco', [['Peito', 'Peito'], ['Ombro', 'Ombros'], ['Abdômen', 'Abdômen']]],
  ['Costas', [['Upper back', 'Costas superiores'], ['Dorsal', 'Dorsais'], ['Trapézio', 'Trapézio'], ['Lombar', 'Lombar']]],
  ['Braço', [['Bíceps', 'Bíceps'], ['Tríceps', 'Tríceps'], ['Antebraço', 'Antebraço']]],
  ['Perna', [['Quadríceps', 'Quadríceps'], ['Posterior', 'Posteriores'], ['Glúteo', 'Glúteos'], ['Panturrilha', 'Panturrilha'], ['Adutor', 'Adutores', true], ['Abdutor', 'Abdutores', true]]],
];

// cor(musculo) devolve a opacidade do vermelho: 0 = não treinado.
export function corpoSvg(cor) {
  const lado = (x, musculos) => {
    const metade = `<path class="pele" d="${SILHUETA}"/>${Object.entries(musculos).map(([m, d]) => { const c = cor(m);
      return `<path class="musculo" d="${d}"/>${c ? `<path class="treinado" d="${d}" fill-opacity="${c.toFixed(2)}"/>` : ''}`; }).join('')}`;
    return `<g transform="translate(${x})">${metade}</g><g transform="translate(${x}) scale(-1 1)">${metade}</g>`;
  };
  return `<svg class="corpo-musculos" viewBox="0 0 360 400" role="img" aria-label="Músculos treinados na semana, de frente e de costas">${lado(90, FRENTE)}${lado(270, COSTAS)}</svg>`;
}
