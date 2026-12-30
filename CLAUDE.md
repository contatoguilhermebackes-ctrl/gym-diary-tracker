# GDT (Gym Diary Tracker) — contexto do projeto

App pessoal de controle de treinos (exercícios, séries, kg, repetições) para o iPhone do usuário. Fluxo de rotinas e treino inspirado no Hevy a pedido do usuário (ele paga o Hevy e quer o mesmo fluxo), mas com nome, ícone e cores próprios — sem marca, logo, selo "PRO", ícones ou ilustrações de exercício do Hevy (no lugar, círculo com a sigla do músculo).

## Por que PWA
O usuário usa Windows (sem Mac/Xcode) e não quer publicar na App Store. Opções avaliadas:
- App nativo Swift: exige Mac; com Apple ID grátis expira a cada 7 dias; conta paga US$ 99/ano.
- Expo Go: só roda com servidor de dev ligado.
- **PWA (escolhido):** instalado via Safari > Compartilhar > "Adicionar à Tela de Início". Sem conta Apple, não expira.

## Hospedagem
- Repositório público: https://github.com/contatoguilhermebackes-ctrl/gym-diary-tracker (público é exigência do Pages grátis; só o código fica visível).
- GitHub Pages, branch `main`, raiz `/`: https://contatoguilhermebackes-ctrl.github.io/gym-diary-tracker/
- Deploy = `git push`; Pages atualiza em ~1 min.
- `gh` instalado em `C:\Program Files\GitHub CLI\gh.exe`, já autenticado. Criar repositório público pelo Claude foi bloqueado pelo classificador de permissões; o usuário rodou os comandos manualmente.

## Arquivos
- `index.html` — shell, CSS inline (tema escuro, safe-area do iPhone, inputs/selects 16px para evitar zoom no iOS), `#avisos` (banners de recorde fora do `#app`).
- `app.js` — telas (`inicio`, `ver` = detalhe da rotina, `rotina` = editor, `escolher` = seletor de exercícios, `criar-ex`, `treino`, `resumo`, `historico`, `detalhe`, `progresso`), abas Treino/Histórico/Progresso, folhas (menus ⋯, tipo de série, relógio) inseridas no DOM sem re-render, ações por delegação (`data-acao`; `data-manter` = não fecha a folha). `editando` diz se os blocos de exercício escrevem no `rascunho` da rotina ou no `estado.atual`.
- `logic.js` — regras puras: migração, poda de ~6 meses (`RETENCAO_DIAS` 183), tipos/numeração de série, recordes, evolução por exercício e por semana, divisão muscular, agregações dos gráficos.
- `dieta.js` — metas (TMB Mifflin-St Jeor / Katch-McArdle se informar % de gordura, fatores de atividade, objetivo −20%/0/+10%, nunca abaixo da TMB; proteína 2,2 g/kg perdendo e 1,8 g/kg nos outros, gordura 25% das kcal, carboidrato no resto) e diário (chave do dia `AAAA-MM-DD` no fuso do aparelho, totais, recentes, `migrarDieta` com a mesma retenção do histórico).
- `alimentos.js` — 373 alimentos por 100 g: TACO 4ª ed. (NEPA/UNICAMP, reprodução permitida citando a fonte) e USDA FoodData Central (domínio público) para o que falta na TACO. Gerado por script a partir das tabelas; não digitar valores à mão.
- `exercicios.js` — banco de exercícios (`MUSCULOS`, `EQUIPAMENTOS`, `EXERCICIOS` = `{ nome, equipamento, musculo, secundarios }`), nomes genéricos em pt-BR.
- `corpo.js` — boneco dos músculos em SVG (desenho próprio, metade espelhada; formas + traços de fibra por músculo; o feminino é gerado do masculino por `aoFeminino`, com peito e cabelo próprios) e `GRUPOS` da lista.
- `test.js` — testes com `node:assert`; rodar `node test.js` (espera `ok`).
- `sw.js` — service worker: responde do cache e atualiza em segundo plano; apaga caches antigos ao ativar. Ao adicionar arquivos, incluir em `ARQUIVOS`; trocar `CACHE` para forçar atualização.
- `manifest.webmanifest`, `gdt-180.png`, `gdt-512.png` (ícone: halter branco em gradiente azul→violeta, gerado com Pillow; nome trocado para forçar o iPhone a buscar de novo).

## Dados (`localStorage`, chave `treino-v1`)
```
{ treinos: [{ inicio, fim, rotina, nRecordes, exercicios: [{ nome, descanso, nota, series: [{ kg, reps, feita, tipo }] }], cardio?: [{ tipo, inicio, fim }] }],
  cardio: { tipo, inicio } | null,   // cardio em andamento
  atual: mesmo formato + descansoFim | null,
  rotinas: [{ nome, dias: [0..6] (getDay, 0 = domingo), exercicios: [{ nome, descanso (s, 0 = padrão), nota, series: [{ kg, reps, tipo }] }] }],
  custom: [{ nome, equipamento, musculo, secundarios }],
  recordes: { [nome]: { maxKg, repsPorKg: { kg: reps }, melhorVolumeSerie, melhor1RM, melhorVolumeTreino, maxReps, repsTreino } },
  descanso: 90,
  boneco: 'M' | 'F',             // desenho dos músculos no Progresso
  residuais: false,              // conta 0,5 série nos músculos secundários
  umRecordePorExercicio: true,   // nRecordes antigos já recontados por migrar
  dieta: { perfil: { sexo, idade, peso, altura, gordura, atividade, objetivo } | null, metas: { kcal, p, c, g } | null,
           dias: { 'AAAA-MM-DD': [{ r (índice da refeição), nome, gramas, kcal, p, c, g (por 100 g, copiados do alimento) }] },
           alimentos: [{ nome, categoria, kcal, p, c, g, porcao? }], favoritos: [nome] } }
```
- `tipo`: `normal` (sem tipo, mostra o número) | `aquecimento` (W) | `feeder` (F amarelo) | `falha` (0RM) | `rm1` (1RM) | `drop` (D, só em séries antigas; fora do menu desde dez/2026). Menos aquecimento, todos contam em volume e recordes. kg/reps ficam como texto digitado; `num()` aceita vírgula.
- `carregar()` passa tudo por `migrar()` (idempotente): rotina antiga `series: <número>` vira N séries vazias; série sem `tipo` vira `normal`; `custom` em texto vira objeto; nomes do histórico fora do banco viram exercício próprio (músculo "Outro"); `recordes` ausente é reconstruído do histórico inteiro antes da poda. Se a leitura falhar, o texto original é guardado em `treino-v1-erro-<data>`.
- Treino vinculado à rotina pelo nome; renomear a rotina (editor ou lápis no título do treino ativo) atualiza o histórico. Num treino livre, o lápis só dá nome àquele treino.

## Comportamento
- Início (aba Treino): banner de treino em andamento, "Rotina de hoje" (rotinas com o dia da semana atual em `dias`; a seção só existe se alguma rotina tem dia; vira junto com o dia ao voltar do segundo plano), "Iniciar treino vazio", "Nova rotina", "Minhas rotinas (N)" com cartões (lista de exercícios, "Começar rotina", ⋯ editar/duplicar/apagar). Tocar no cartão abre o detalhe da rotina: gráfico dos últimos 3 meses (Volume/Repetições/Duração, um ponto por treino da rotina) e séries da última vez de cada exercício, em qualquer rotina (ou do modelo).
- Editor de rotina: Salvar só com título + 1 exercício; dias da semana (vários por rotina, várias rotinas por dia; duplicar não copia os dias); por exercício: ⋯ (substituir, mover, remover), Descanso (padrão ou 30s a 5min), Nota, séries KG/REPS; tocar no número da série escolhe o tipo ou remove; arrastar a série para a direita (40% da largura) também remove, no editor e no treino.
- Seletor: busca sem acento, filtros de equipamento e músculo, recentes no topo, seleção múltipla; "Criar" cadastra exercício próprio.
- Treino ativo: Duração, Volume, Séries e "Faltam N exercícios" (completo = todas as séries marcadas). ANTERIOR = última vez do exercício em qualquer rotina (o histórico é por exercício, não por rotina), n-ésima série de trabalho com n-ésima de trabalho e aquecimento com aquecimento (`parearAnteriores`); tocar copia; ✓ com campo vazio copia. Valores do modelo da rotina vêm preenchidos; em branco, aparecem os da última vez. Exercício sem séries na rotina começa com as séries da última vez.
- ✓ inicia o descanso do exercício (ou o padrão global), exceto se a próxima série for drop. Barra embaixo com −15s/+15s (também mudam o padrão global, mínimo 15s)/Pular; bip ao zerar. Botão de relógio: Timer (±15s, Iniciar) e Cronômetro.
- 1RM estimado (Epley; 1 rep = o próprio peso) embaixo do nome do exercício no treino ativo: recorde salvo × melhor série marcada hoje, atualiza a cada ✓ ou edição de kg/reps; gravado em `recordes` ao concluir. `migrar` refaz `melhor1RM` a partir de `repsPorKg`.
- Recordes: aquecimento nunca conta (nem volume, nem séries, nem músculos). No máximo UM por exercício por treino, o mais importante (`PRIORIDADE` em logic.js), no banner (`atual.avisados`), no resumo e em `nRecordes`; as outras marcas continuam gravadas. Ao marcar uma série que bate carga máxima, mais reps num kg já feito ou (peso corporal) mais reps numa série, aparece um banner dentro do app (`notificar`). Sem notificação do sistema: o usuário pediu para tirar em dez/2026. A primeira vez de um exercício não é recorde. Recordes só são gravados ao concluir (desmarcar não deixa recorde falso).
- Concluir exige 1 série marcada, salva só as marcadas e mostra o resumo: duração, volume, séries, recordes; "O que você evoluiu" (recordes, exercícios com mais carga máx./volume — ou reps no peso corporal — que a última vez, semana acima da anterior); "Sem evolução"; comparação com a última execução da rotina (▲▼ volume, reps, duração); semana atual × passada (segunda a domingo); grupos musculares (em %; secundários só com residuais ligadas). Banner quando a semana passa a anterior em séries ou volume.
- Histórico guarda só ~6 meses (era 90 dias até dez/2026; o que já tinha sido podado não volta) (poda ao carregar e ao concluir); recordes ficam em `estado.recordes`. Detalhe do treino com séries e grupos musculares; "Tornar rotina" (salvar em cima de uma rotina existente ou abrir o editor como nova rotina); apagar; backup (exportar via share sheet no iOS / importar JSON, que também passa por `migrar`).
- Progresso: no topo, relatório da semana (segunda a domingo, setas ‹ ›): treinos com musculação, tempo total (inclui cardio), séries, volume e minutos de cardio com "mínimo 150 (OMS)" (`CARDIO_MIN`), sem textos de explicação (o usuário não quer; se precisar, bem curto). Embaixo, "Séries por grupamento": boneco de frente e costas (`corpo.js`) com vermelho relativo ao músculo mais treinado da semana (conta só o músculo principal) e lista por grupo (`GRUPOS`; adutor e abdutor só aparecem se treinados; Corpo inteiro, Cardio e Outro ficam fora). O cartão de cardio da semana também aparece no resumo do treino. Cardio só conta depois de encerrado/treino concluído. Depois, chave "Contar séries residuais" (`estado.residuais`, desligada por padrão; ligada, cada série soma 0,5 nos secundários, aqui e nos grupos musculares do resumo e do detalhe). Ao lado, em duas colunas, Masculino/Feminino (`estado.boneco`, 'M' por padrão; não tem relação com o sexo da Dieta). Por último, botão "Gráficos e recordes", sempre recolhido ao abrir a aba: cardio, volume e reps por semana, duração por treino; por exercício, recordes, tabela de mais reps por carga e gráficos (carga máx., 1RM Epley, volume; reps no peso corporal).

- Cardio (Esteira, Corrida (rua), Bicicleta — `TIPOS_CARDIO`): "Iniciar cardio" na aba Treino e na tela do treino. Painel em `#cardio` (fora do `#app`, não re-renderiza com as telas): relógio SVG com arco de segundos e de minutos animados por CSS (atraso negativo `--s`/`--m`), Minimizar vira pílula flutuante acima das abas. Encerrar: com treino em andamento entra em `atual.cardio`; sem treino vira um item do histórico só com cardio (`exercicios: []`). Concluir o treino encerra o cardio junto; `finalizar` aceita treino só com cardio e puxa o `inicio` para o começo do cardio (conta no tempo do treino). Lixeira no canto do painel (`cardio-descartar`) descarta só o cardio, com confirmação, sem mexer no treino. Descartar o treino descarta o cardio em andamento.

- Dieta (aba Dieta, última da barra): setas por dia (não passa de hoje), anel de kcal (meta − consumido), barras de P/C/G, 5 refeições (Café da manhã, Almoço, Lanche, Jantar, Ceia). "+ Adicionar alimento" abre busca (todas as palavras, sem acento; recentes no topo; abas Todos/Favoritos, estrela em cada linha favorita, `dieta.favoritos` = nomes) → folha com gramas, porção do alimento, 100 g/200 g e prévia → Adicionar. Tocar no item edita gramas ou remove. "Criar" cadastra alimento próprio por 100 g. Metas: perfil → TMB, gasto e meta calculados; os 4 valores ficam editáveis (mudar o perfil recalcula e sobrescreve). P/C/G editáveis em Gramas, g/kg (do peso do perfil) ou % das calorias (`perfil.modo`; `deGramas`/`paraGramas`); a meta salva é sempre em gramas. Em %, mudar as calorias mantém as porcentagens. `carregar()`/importar passam por `migrarTudo` = `migrar` + `migrarDieta`.

## Limitações conhecidas
- Dados só no aparelho; apagar o app da tela de início apaga os dados — exportar backup.
- Atualização aparece no iPhone só na segunda abertura após o push (cache do service worker).
- Bip e avisos só com o app aberto.
- Bip pode ser silenciado pela chave de silencioso do iPhone.
- Não testado em iPhone real; telas conferidas no navegador embutido (390×844). Registro do service worker não pôde ser testado nesse ambiente.

## Fora do escopo por enquanto
Dieta: copiar refeição de outro dia, água, registro de peso, gráficos da dieta, leitor de código de barras, renomear refeições. Superséries, faixa de reps (8–12), pastas de rotinas, exercícios de tempo/distância, seção Explorar.

## Visual (dez/2026)
- Nome no iPhone: GDT (`apple-mobile-web-app-title`, `short_name`). Ícone `gdt-*.png` (nome novo para o iOS não reaproveitar o antigo; o ícone só muda se remover e adicionar de novo à Tela de Início — exportar backup antes, porque remover apaga os dados).
- Tema escuro com gradiente azul→violeta (`--grad`), botões/campos em pílula, barra de abas flutuante com blur. Efeito "liquid glass" (vidro translúcido, reflexo discreto) só nos controles clicáveis: abas, botões redondos, ⋯, chips, SÉRIE, ✓, botões do descanso — bloco no fim do CSS. Sem brilho/sombra colorida (o usuário não quer ícones "emitindo luz").
- Animações: entrada de tela só ao trocar de tela (`ir()` põe `.anim` + `.anim-<dir>` em `#app` por 600 ms; `direcao()`: abas deslizam para o lado, tela mais funda entra da direita, voltar da esquerda, treino/seletor/resumo sobem; `render()` comum não anima para não piscar), folha desce ao fechar (`fecharFolha`), série nova entra (`tr.nova`), ✓ com `pop`, folhas sobem, gráficos desenham a linha, barras de músculo crescem. `prefers-reduced-motion` desliga tudo.
- Base de exercícios: versões máquina/Smith adicionadas para os exercícios livres que não tinham (bloco no fim de `exercicios.js`).

- Modo app no iPhone (Tela de Início, sem barras do Safari): áreas seguras em `--sat`/`--sab` (env()); `body::before` cobre a faixa da barra de status; cabeçalhos fixos usam `top: var(--sat)`; conteúdo e cabeçalhos começam em `--topo` (área segura + 12px); barras flutuantes (abas, descanso, botão do seletor) em `bottom: var(--base)`, 8px acima da borda da tela no iPhone com barra de início. Para simular no navegador: `document.documentElement.style.setProperty('--sat','59px')` e `--sab` `34px` (iPhone 15/16).
