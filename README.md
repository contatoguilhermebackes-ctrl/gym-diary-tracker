# Gym Diary Tracker - App de Treino Gratuito

> **App experimental.** Totalmente gratuito e open-source. Pode ter bugs e mudar sem aviso; exporte um backup dos seus dados de vez em quando.

GDT é um diário de treinos para iPhone: rotinas, séries, carga, repetições, timer de descanso, recordes e gráficos de progresso. Roda como PWA (app da web instalado na Tela de Início), sem App Store, sem conta e sem anúncios.

**Abrir:** https://contatoguilhermebackes-ctrl.github.io/gym-diary-tracker/

## Instalar no iPhone

1. Abra o link acima no **Safari**.
2. Toque em **Compartilhar** > **Adicionar à Tela de Início**.
3. Abra o GDT pelo ícone criado.

## O que faz

- Rotinas com exercícios, séries modelo e descanso por exercício
- Treino ativo com duração, volume, séries e valores da última vez
- Tipos de série: aquecimento, feeder, falha (0RM) e 1RM; arrastar a série para a direita remove
- Timer de descanso, cronômetro e recordes pessoais com aviso na hora
- Resumo do treino com evolução, comparação semanal e grupos musculares
- Histórico dos últimos 6 meses, cardio (esteira, corrida na rua, bicicleta) e gráficos de progresso por exercício
- Relatório por semana, com minutos de cardio comparados ao mínimo recomendado pela OMS
- Dieta: metas de calorias e macros (TMB), diário por refeição e banco de alimentos brasileiros (tabela TACO/UNICAMP e USDA)
- Banco de exercícios em português, com cadastro de exercícios próprios
- Funciona offline

## Seus dados

Tudo fica só no seu aparelho (`localStorage`); nada é enviado para servidor. Se você remover o app da Tela de Início, os dados são apagados. Use **Histórico > Exportar backup** antes.

## Limitações

- Os avisos de recorde e o bip de descanso só funcionam com o app aberto.
- Atualizações aparecem na segunda vez que o app é aberto.
- Feito e testado principalmente para iPhone.

## Desenvolvimento

HTML, CSS e JavaScript puros, sem build e sem dependências.

```
index.html          tela e estilos
app.js              telas e interações
logic.js            regras (recordes, evolução, migração de dados)
exercicios.js       banco de exercícios
sw.js               service worker (cache offline)
test.js             testes: node test.js
```

Para rodar localmente, sirva a pasta com qualquer servidor estático, por exemplo `python -m http.server`, e abra `http://localhost:8000`.

## Licença

[MIT](LICENSE) © 2026 Guilherme B. Almeida

A licença MIT existe só para garantir que qualquer pessoa possa usar, copiar, modificar e distribuir este repositório livremente. O app é fornecido "como está", sem garantia de nenhum tipo. O autor não se responsabiliza por perda, vazamento ou uso indevido de dados de quem usar o app, nem por cópias, versões modificadas ou vendas deste código feitas por terceiros, por qualquer motivo.

## Créditos dos dados de alimentos

- TACO - Tabela Brasileira de Composição de Alimentos. NEPA-UNICAMP. 4. ed. rev. e ampl. Campinas: NEPA-UNICAMP, 2011.
- USDA FoodData Central (SR Legacy), domínio público.

As metas de dieta são estimativas por fórmula e não substituem nutricionista ou médico.
