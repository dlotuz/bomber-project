# Visual Power, etapa A: fase CLÁSSICA com o bomber clássico do Power

Branch: `power-bomber`. Data: 2026-10-14.

## 1. Objetivo e contexto

O objetivo de longo prazo é dar ao Crown Blast a pegada do **Power Bomberman** (fã-jogo em GameMaker, versão 0.7.8c):
sprites, arenas, efeitos, HUD e jogabilidade. Os **personagens são os do Power** (e, depois, personagens novos no mesmo
formato), não os do Super Bomberman 4. Telas e configurações continuam sendo as do Crown Blast, que já tem as suas
próprias. Mais tarde vêm também mais jogadores (o Power vai até 12), arenas grandes (35×17) e outras fases do Power.

Esta etapa (A) cria a fundação desse visual e entrega a primeira peça jogável:

- a fase **Clássica PB** na seleção de fases: regras da fase 1, tudo na tela com a arte do Power (arena clássica
  13×11, blocos destrutíveis com a queima, bomba e explosão);
- nessa fase, **todos os jogadores aparecem como o bomber clássico do Power, na cor da vaga**, seja qual for o
  personagem escolhido na seleção atual (que ainda é a do SB4);
- a partida nessa fase em **320×224**, a resolução padrão do Power.

Fora do escopo (etapas seguintes): seleção de personagens do Power e personagens novos, HUD do Power, outras fases do
Power, sons, itens no chão e montarias com arte do Power, efeitos de pixel na fase Clássica PB, jogabilidade do
Power (tempos, itens) e o projeto B (mais de 5 jogadores, arenas maiores).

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
      └──► desenhista Power (novo)       ← fase Clássica PB (14)
               lê web/public/power-pack/ (PNGs + pacote.json)
```

Por que um desenhista próprio, e não converter a arte para o formato da ROM: o formato SNES limita a 256 px de largura,
16 cores por paleta, 8 paletas de sprite (já todas usadas) e não tem transparência. Isso não comporta o HUD do Power,
12 jogadores nem arenas de 35×17. O desenhista Power segue o modelo do desenhista sem ROM que já existe
(`render/draw-game.ts`) e o reaproveita para o que ainda não tem arte do Power (itens, montarias, HUD).

### 2.1 Peças novas

1. **Conversor** `web/scripts/power-pack/build.mjs` (roda na máquina do autor): lê a pasta extraída e grava
   `web/public/power-pack/`. Recebe o caminho da extração por argumento ou pela variável `POWER_EXTRAIDO`. Novas arenas
   e personagens entram como novas entradas no conversor.
2. **Desenhista** `web/src/render/power/`: carrega o pacote, desenha a rodada e escolhe o quadro de cada animação.
3. **Base de tela variável** em `render/display.ts`: hoje a base é fixa em 256×224. Cada tela pode declarar a largura
   da base; a batalha na fase Clássica PB usa 320×224 e as demais telas continuam em 256×224. O encaixe na janela
   usa a largura da tela atual; numa base que não é a de 256, o pixel é quadrado (a proporção 4:3 da TV é do SNES).

### 2.2 Fase 14 (Clássica PB)

- `game/stages.ts`: `COPIES[14] = 1`, `STAGE_MAX = 14`, `14` em `VISIBLE_STAGES`. O núcleo joga a fase 1.
- Nome na seleção de fase: "Clássica PB" (a fonte da ROM não tem "w"). A prévia da seleção (ainda do SB4) é a da fase 1.
- A tela de batalha usa o desenhista Power quando a fase da interface é 14 e o pacote está carregado.
- Servidor da sala (`server/sala.mjs`): o limite de fase sobe de 13 para 14, e a 14 entra nas fases da partida rápida.

## 3. Pacote `web/public/power-pack/`

| Arquivo | Conteúdo | Origem |
|---|---|---|
| `classica-fundo.png` (320×224) | fundo pronto: decoração, borda, piso (com a sombra semitransparente já aplicada) e pilares, no lugar exato da tela | `spr_map_classic_bg`, `spr_map_classic_border_standard`, `tl_map_classic`; room `rm_battle_classic1c` (camadas `Border`, `Floor`, `Floor2`) |
| `classica-blocos.png` (128×16) | 8 quadros de 16×16: bloco parado, 6 de queima, bloco de pressão | `tl_map_classic_soft`, tiles 16, 2–7 e 24 |
| `efeitos.png` (1024×16) | 64 quadros de 16×16: bomba (4) e explosão (60) | `spr_bomb_normal`, `spr_explosion` |
| `classico-0.png` … `classico-4.png` (330×264 cada) | folha do bomber (10×8 células de 33×33) já colorida, uma por vaga | `spr_b_white` (vaga 1); `spr_b_black` + `spr_p_normal` (vagas 2–5) |
| `pacote.json` | versão, nomes dos arquivos e índices dos quadros | gerado |

Detalhes da extração:

- Tilesets do Power usam células de 20 px (tile de 16 px + 2 px de margem): o tile `i` começa em
  `(col·20+2, lin·20+2)`, com `col = i % ⌊largura/20⌋` e `lin = ⌊i / ⌊largura/20⌋⌋`.
- Na room `rm_battle_classic1c` (336×304) o campo 13×11 ocupa os pixels (64,64)–(272,240). Na tela de 320×224 do
  Crown Blast o campo fica em (56,40), então a room é desenhada deslocada de (−8, −24). A camada `Paint` (Reversi), a
  `Soft0` (marcadores de configuração), a `SolidSoft` (lógica) e as instâncias de controle não entram.
- A decoração `spr_map_classic_bg` é repetida lado a lado pela tela inteira, alinhada à instância `obj_map_classic_bg`
  (room (16,0)).
- Explosão (`spr_explosion`, 16×16, 60 quadros): 0–3 centro, 4–7 meio horizontal, 8–11 meio vertical, 12–15 ponta
  direita, 16–19 ponta esquerda, 20–23 ponta de cima, 24–27 ponta de baixo, 28–43 junções em T, 44–59 cantos; cada peça
  vai de grossa (0) a fina (3).
- Cores das vagas: `spr_p_normal` (17×28) tem as cores-chave na coluna 0 e uma paleta por coluna. O conversor troca, em
  `spr_b_black`, cada cor igual a uma cor-chave pela cor da mesma linha na coluna da vaga: vaga 2 preto = coluna 3,
  vaga 3 vermelho = coluna 4, vaga 4 azul = coluna 5, vaga 5 verde = coluna 6. A vaga 1 é o `spr_b_white` sem troca.

## 4. Animações do bomber clássico

Folha `spr_b_white`/`spr_b_black`: linhas 0–3 = direções baixo, direita, cima, esquerda. No núcleo, `face` 0 = cima,
2 = direita, 4 = baixo, 6 = esquerda.

| Ação do núcleo (`PlayerAct`) | Quadros da folha do Power |
|---|---|
| `idle`, `held`, `launched`, `pushed`, `dropped`, `mounting`, `dismount` | coluna 0 da direção |
| `walk`, `bad` | colunas 0, 1, 2 da direção, pela sequência de passos atual (`walkFrame`) |
| `punch`, `pPunch` | coluna 3 |
| `detonate` | coluna 5 |
| `lift`, `throw` | coluna 6 |
| `carryIdle` | coluna 7 |
| `carryWalk` | colunas 7 e 8 alternando com os passos |
| `dying` | linha 4, colunas 0–8 ao longo dos 22 ticks da morte |
| `shocked` | linha 5, colunas 0–2, 8 ticks cada |
| `stunned` | linha 5, colunas 6–9 (giro), 6 ticks cada |
| `victory` | linha 6, colunas 0–7, 8 ticks cada, em laço |
| `dance` | linha 7, colunas 0–7, 8 ticks cada, em laço |

- A coluna 4 (chute) não tem ação própria no núcleo e fica para quando a jogabilidade do Power entrar.
- O corpo ocupa x 8–23, y 7–30 da célula de 33×33 (pés em y≈30). A célula é desenhada em `(px(x) − 16, px(y) − 23)`.
  Esses dois números ficam em constantes, ajustados na verificação visual.

## 5. Desenho da rodada

- Tela de 320×224. Ordem: fundo pronto → blocos (parados, queimando, pressão) → explosões → o desenho sem ROM atual
  (`drawRound`) num canvas de 256×224 sobreposto em x = 32, sem a arena, sem as chamas e sem os jogadores (itens, bombas
  com a arte do Power, bombas voando e na mão, montarias, HUD) → jogadores do Power, ordenados por Y, com a etiqueta "nP".
- O campo 13×11 do Crown Blast cai casa a casa no campo da arena do Power.
- Itens no chão, ovos, montarias e o HUD usam a arte atual sem ROM nesta etapa. O Bomber Vingador usa o bomber do Power
  semitransparente.
- Os efeitos de pixel (`render/fx`, sombras suaves) ficam desligados na fase Clássica PB.
- Os nomes da sala online acima das cabeças acompanham o deslocamento de 32 px.

## 6. Erros

- Pacote ausente ou inválido (download falhou, imagem faltando): a fase Clássica PB usa o desenho da fase 1 do SB4
  e registra um aviso no console uma vez. A partida segue normalmente.
- O conversor falha com mensagem clara quando falta um sprite, tile ou room esperado na pasta extraída, ou quando uma
  camada usa tile espelhado/girado (não suportado).

## 7. Testes

- Conversor: decodificar e codificar PNG ida e volta; posição dos tiles; troca de cores; o pacote gerado tem as imagens
  nos tamanhos que o `pacote.json` declara.
- Mapa de animações: cada `PlayerAct` em cada direção resolve para uma célula dentro da folha (colunas 0–9, linhas 0–7).
- Fases: `coreStage(14) === 1`, a 14 aparece em `VISIBLE_STAGES` e no servidor.
- Tela: `fitScale`, `screenLayout` com bases de 256 e 320 de largura.
- Desenhista: desenhar uma rodada inicial da fase 14 com um contexto falso desenha o fundo, os blocos e os 5 jogadores.
- A suíte atual inteira (`npm test`) e o `npm run build` continuam passando.
- Verificação visual: captura da fase Clássica PB no jogo comparada lado a lado com a arena montada a partir da room
  do Power.
