# Visual Power, etapa A: fase CLÁSSICA e personagem CLÁSSICO

Branch: `power-bomber`. Data: 2026-10-14.

## 1. Objetivo e contexto

O objetivo de longo prazo é dar ao Crown Blast o layout, os sprites, o HUD, as arenas, os efeitos e a jogabilidade do
**Power Bomberman** (fã-jogo em GameMaker, versão 0.7.8c), mantendo a base do Super Bomberman 4. Mais tarde vêm
também mais jogadores (o Power vai até 12) e arenas grandes (35×17).

Esta etapa (A) cria a fundação desse visual e entrega a primeira peça jogável:

- a fase **CLÁSSICA** na seleção de fases: regras da fase 1, tudo na tela com a arte do Power (arena clássica 13×11,
  blocos destrutíveis com a queima, bomba e explosão);
- o personagem **CLÁSSICO** na seleção de personagens: o bomber branco do Power, com a cor da vaga;
- a partida na fase CLÁSSICA em **320×224**, a resolução padrão do Power.

Fora do escopo (etapas seguintes): HUD e menus do Power, outras arenas e skins, sons, itens no chão e montarias com
arte do Power, efeitos de pixel na fase CLÁSSICA, jogabilidade do Power (tempos, itens) e o projeto B (mais de 5
jogadores, arenas maiores).

### Origem da arte

- Os gráficos saem do `data.win` do Power Bomberman, extraídos com o UndertaleModTool CLI 0.9.2.0 para
  `D:\Projetos IA\power-bomber-extraido` (`sprites/<nome>/<nome>_<i>.png`, `backgrounds/*.png`, `sprites.json`,
  `rooms/*.json`). O jogo foi compilado com YYC: não há código GML; a lógica do Power vem do manual e do changelog.
- O pacote convertido é versionado no repositório, como o `rom-pack.dat`, para quem clona o projeto (e hospeda a sala
  online) ter o visual sem precisar do Power. Os créditos ao Power Bomberman entram ao final do projeto.
- A regra de originalidade de `docs/arte-hd/ENCOMENDA.md` vale só para os pacotes de arte HD; o desenhista Power é um
  caminho separado.

## 2. Arquitetura

```
núcleo (regras, CPU, online)            ← não muda
      │ RoundState
      ├──► desenhista ROM (SB4)          ← fases atuais, sem mudança
      └──► desenhista Power (novo)       ← fase CLÁSSICA
               lê web/public/power-pack/ (PNGs + pacote.json)
```

Por que um desenhista próprio, e não converter a arte para o formato da ROM: o formato SNES limita a 256 px de largura,
16 cores por paleta, 8 paletas de sprite (já todas usadas) e não tem transparência. Isso não comporta o HUD do Power,
12 jogadores nem arenas de 35×17. O desenhista Power segue o modelo do desenhista sem ROM que já existe
(`render/draw-game.ts`): desenha a partida em canvas a partir do estado.

### 2.1 Peças novas

1. **Conversor** `web/scripts/power-pack/build.mjs` (roda na máquina do autor): lê a pasta extraída e grava
   `web/public/power-pack/`. Recebe o caminho da extração por argumento ou pela variável `POWER_EXTRAIDO`. Novas arenas
   e skins entram como novas entradas no conversor.
2. **Desenhista** `web/src/render/power/`: carrega o pacote, desenha a rodada e expõe o quadro de cada animação.
3. **Base de tela variável** em `render/display.ts`: hoje `SCREEN_W = 256` é fixo. Cada tela passa a declarar o tamanho
   da base; a batalha na fase CLÁSSICA usa 320×224 e as demais telas continuam em 256×224. O encaixe na janela (modos
   `hd` e `classic`, bordas) usa o tamanho da tela atual.

### 2.2 Fase 14 (CLÁSSICA)

- `game/stages.ts`: `COPIES[14] = 1`, `STAGE_MAX = 14`, `14` em `VISIBLE_STAGES`. O núcleo joga a fase 1.
- A tela de batalha escolhe o desenhista Power quando a fase da interface é 14 e o pacote está carregado.
- Servidor da sala (`server/sala.mjs`): o limite de fase sobe de 13 para 14.
- Nome na seleção de fase: "CLÁSSICA".

### 2.3 Personagem CLÁSSICO

- Entra em `render/art/charskins.ts` como skin com `base: 0` (Blanco), para o núcleo e a sala o tratarem como os demais.
  `CHAR_COUNT` e `CHAR_MAX` (`server/chars.mjs`) sobem juntos, e o teste `tests/net/chars.test.ts` continua valendo.
- Na fase CLÁSSICA é desenhado com a arte do Power. Nas fases do SB4 e na tela de seleção (ainda do SB4) aparece como o
  Blanco, com o nome "CLÁSSICO". Essa limitação some quando o visual Power cobrir menus e outras fases.

## 3. Pacote `web/public/power-pack/`

| Arquivo | Conteúdo | Origem |
|---|---|---|
| `arena-classica.png` | piso (com a sombra sob a parede já aplicada), pilares, borda, decoração lateral, bloco destrutível parado e quadros de queima | `tl_map_classic`, `tl_map_classic_soft`, `spr_map_classic_border_standard`, `spr_map_classic_bg`, room `rm_battle_classic1c` (camadas `Floor`, `Floor2`, `Border`) |
| `efeitos.png` | bomba (4 quadros) e explosão (15 peças × 4 quadros) | `spr_bomb_normal`, `spr_explosion` |
| `classico-<cor>.png` | folha do bomber (10×8 células de 33×33) já colorida, uma por cor de vaga | `spr_b_white` (branco); `spr_b_black` + `spr_p_normal` (preto, vermelho, azul, verde) |
| `pacote.json` | retângulo de cada quadro no PNG, ponto de apoio, duração, versão do pacote | gerado |

Detalhes da extração:

- Tilesets do Power usam células de 20 px (tile de 16 px + 2 px de margem): o tile `i` começa em
  `(col·20+2, lin·20+2)`, com `col = i % (largura/20)`.
- A arena clássica (`rm_battle_classic1c`) tem o campo de 13×11 nas casas x 4..16, y 4..14 da room (tiles de 16 px).
  A camada `Paint` (Reversi) não entra.
- Explosão (`spr_explosion`, 16×16, 60 quadros): 0–3 centro, 4–7 meio horizontal, 8–11 meio vertical, 12–27 pontas
  (direita, esquerda, cima, baixo), 28–43 junções em T, 44–59 cantos; cada peça vai de grossa a fina.
- Cores das vagas: `spr_p_normal` tem as cores-chave na coluna 0 e uma paleta por coluna (coluna 2 = original;
  3 em diante = preto, vermelho, azul, verde, …). O conversor troca cada cor-chave pela da coluna escolhida.
  Ordem das vagas: P1 branco, P2 preto, P3 vermelho, P4 azul, P5 verde (ordem do Power).

## 4. Animações do CLÁSSICO

Folha `spr_b_white`: linhas 0–3 = direções baixo, direita, cima, esquerda.

| Animação do Crown Blast | Quadros da folha do Power |
|---|---|
| parado | coluna 0 |
| andando | colunas 0, 1, 0, 2 |
| soco (`punch`, `pPunch`) | coluna 3 |
| chute | coluna 4 |
| detonar | coluna 5 |
| levantar, carregar, andar carregando, arremessar | colunas 6–8 |
| morrendo | linha 4, colunas 0–8 |
| chocado | linha 5, colunas 0–2 |
| atordoado | linha 5, colunas 6–9 (giro) |
| vitória, dança | linhas 6–7, colunas 0–7 |
| rosto no HUD | linhas 6–7, colunas 8–9 |
| lançado, segurado, empurrado, montado, Bomber Vingador | pose mais próxima (parado ou atordoado) |

- As durações seguem as do Crown Blast (`render/anim/player-anim.ts`; andar = 12/8/12/8 ticks). Se a comparação visual
  mostrar ritmo diferente do Power, ajusta-se só a tabela.
- O corpo ocupa x 8–23, y 7–30 da célula de 33×33 (pés em y≈30): a célula é desenhada em (−8, −15) relativo ao canto
  da casa.

## 5. Desenho da rodada

- Ordem: decoração lateral → borda → piso → pilares → blocos (parados e queimando) → explosões → bombas → jogadores
  (ordenados por Y) → HUD atual, centralizado na largura de 320.
- O campo 13×11 do Crown Blast cai casa a casa no campo da arena do Power, centralizado na tela de 320 px.
- Itens no chão, ovos, montarias e o Bomber Vingador usam a arte atual (sem ROM, `render/art/*`) nesta etapa.
- Os efeitos de pixel (`render/fx`, sombras suaves) ficam desligados na fase CLÁSSICA.

## 6. Erros

- Pacote ausente ou inválido (download falhou, `pacote.json` sem um quadro): a fase CLÁSSICA usa o desenho da fase 1
  do SB4 e registra um aviso no console uma vez. A partida segue normalmente.
- O conversor falha com mensagem clara quando falta um sprite ou tile esperado na pasta extraída.

## 7. Testes

- Conversor: o `pacote.json` gerado referencia só retângulos dentro das imagens, e todos os quadros previstos existem.
- Mapa de animações: cada animação do Crown Blast tem quadros do Power para as 4 direções.
- Fases: `coreStage(14) === 1`, a 14 aparece em `VISIBLE_STAGES`, o servidor aceita a fase 14.
- Personagens: `CHAR_COUNT` (cliente) = `CHAR_MAX + 1` (servidor).
- Tela: `fitScale`, `screenLayout` e afins com bases de 256 e 320 de largura.
- Desenhista: desenhar uma rodada inicial da fase 14 não lança erro e pinta o quadro inteiro.
- A suíte atual inteira (`npm test`) e o `npm run build` continuam passando.
- Verificação visual: captura da fase CLÁSSICA no jogo comparada lado a lado com a arena montada a partir da room do
  Power.
