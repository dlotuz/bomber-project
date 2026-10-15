# Visual Power, etapa B: partida completa na fase Clássica PB

Branch: `power-bomber`. Data: 2026-10-15. Continua a etapa A (`2026-10-14-power-classica-design.md`).

## 1. Objetivo

Do começo ao fim da partida na fase Clássica PB (14), tudo que se vê e ouve é do Power Bomberman:

1. **HUD do Power** na largura toda (320×24): barra, relógio, rostos dos bombers do Power e vitórias.
2. **Itens do Power:** ícones na moldura animada, surgimento, coleta, queima por explosão, itens voando, caveira e ovo.
3. **Faixas "HURRY UP" e "TIME UP"** do Power.
4. **Sons do Power** em todos os eventos da partida, **música de batalha** e as vinhetas (começo, placar, vitória,
   empate), com as vozes clássicas do Power.

Fora do escopo: menus e seleção de personagens, outras fases, montarias (Louies), jogabilidade do Power, 12 jogadores.
A animação do bomber continua com o ritmo do Crown Blast: o Power é compilado (YYC) e não dá para medir o ritmo dele
sem rodar o jogo.

## 2. Fontes (extração e pasta do jogo)

- Sprites em `D:\Projetos IA\power-bomber-extraido\sprites`; sons e músicas em `D:\Downloads\powerbomberman078c`
  (`sound/`, `music/`), copiados pelo conversor (argumento 2 ou `POWER_JOGO`).
- **HUD:** `spr_battle_hud` (320×24, só a barra); relógio em `spr_battle_hud_numbers_2` (16×16, origem (4,0); 0–9,
  `:` 10, `-` 11, vazio 12, `∞` 13) nas posições x 12 (minuto), 20 (dois-pontos, pisca), 28 e 36, y 4; rostos = célula
  (coluna 8, linha 6) da folha do bomber, área x 8–23, y 18–31 (16×14), em x = 50 + 21·vaga, y 5; vitórias em
  `spr_battle_hud_numbers` (8×8; 0–9) em (x + 9, 12). Rosto de quem morreu: semitransparente (o Power não tem rosto
  chorando).
- **Itens:** `spr_item` (16×16, origem (8,8), quadro = id do item no Power + 1) sobre `spr_item_frame` (7 quadros; 0–5
  borda girando as cores, 15 fps). Mapa dos itens do Crown Blast: bomba 1, fogo 2, patins 3, passa-bomba 10,
  passa-bloco 11, coração 12, caveira (0x21–0x2c) 13, colete 15, remoto 16, perfurante 17, chute 64, soco 66,
  luva 67, golpe P 70, fogo total 100, ovo (0x30–0x3f) 113; os outros (relógio, fantasia, estrela) = 0 ("?").
  Surgimento `spr_item_spawn` (24×24, origem (4,2), 6 quadros), coleta `spr_item_pick` (16×32, origem (0,16),
  14 quadros a 60 fps), queima `spr_burnt_item` (16×32, origem (0,16), 8 quadros).
- **Faixas:** `spr_text_hurry` (36×48, origem (18,24); H U R Y P) e `spr_text_time_up` (256×128, origem (128,64)).
- **Sons** (conjunto Power, que completa o Saturn): bomba `sfx_power/bomb`, explosão `sfx_power/explosion`, item
  `sfx_power/item`, caveira `sfx_power/skull`, contágio `sfx_saturn/infect`, chute `sfx_power/kick`, soco
  `sfx_power/punch`, arremesso `sfx_saturn/throw`, quique `sfx_power/bounce`, pouso `bombland`, morte `sfx_saturn/ko`
  + voz `voice/death1..7`, atordoado `stun` + voz `voice/stun1..4`, hurry `sfx_saturn/hurryup` + voz `voice/hurryup`,
  bloco de pressão `sfx_power/pressure`, vitória `win`, tempo esgotado `timeup` + voz `voice/timeup`.
- **Música:** batalha `music/battle/super1__8333_1072203_N.ogg` (Super Bomberman, laço nas amostras 8333–1072203; o
  sufixo `_N` = não acelera no hurry). Vinhetas: começo `battle_start.ogg` + voz `voice/start`, placar
  `battle_scoreboard.ogg`, vitória `battle_victory.ogg` + voz `voice/winner`, empate `battle_draw.ogg` + voz
  `voice/draw`. A faixa padrão da fase clássica no Power não é legível (YYC); a escolha da `super1` é nossa.

## 3. Arquitetura

- **Pacote** (`web/public/power-pack/`, versão 2): os PNGs novos (tiras de quadros) e a pasta `som/` com os WAV/OGG
  usados; o `pacote.json` lista as tiras, os sons por nome e as músicas com o laço em segundos.
- **Desenho:** o `drawRound` passa a pular também `items`, `eggs` e `hud`; o desenhista Power desenha os itens (grade
  e voando), o efeito de coleta, o HUD na base de 320 e as faixas. Um estado de efeitos Power (`PowerFx`) guarda as
  coletas, alimentado pelos eventos da partida.
- **Áudio:** um `PowerAudio` (eventos → nomes de som; músicas e vozes do Crown Blast → arquivos do Power) sobre um
  tocador de amostras (`SamplePlayer`, WebAudio com contexto próprio). O `AudioDirector` ganha `setPowerStage(on)` e
  `setPowerAudio(p)`: com a fase Power ligada, eventos, músicas e vozes mapeadas vão para o Power e o som da ROM fica
  calado; o que não tem mapa (menus) segue para a ROM e cala a música do Power. A tela de batalha, a seleção de fase
  (ao começar a sequência "BATALHA!") e a sala online ligam/desligam a fase Power.

## 4. Erros

- Pacote ou som que não carrega: a partida segue sem aquele som (aviso no console uma vez); o desenho cai no da fase 1
  como na etapa A.
- Navegador sem Ogg Vorbis: as músicas não tocam; os efeitos (WAV) continuam.

## 5. Testes

- Conversor: tiras com o tamanho certo; sons e músicas copiados; laço em segundos.
- `PowerAudio`: cada evento toca o som certo (tocador falso); músicas e vozes mapeadas; o resto não.
- `AudioDirector`: com a fase Power, música mapeada não chega ao sink da ROM; música de menu chega e cala o Power.
- Desenho: itens com moldura e ícone certos; surgimento nos primeiros ticks; HUD com relógio, rostos e vitórias;
  faixas.
- Suíte inteira, `tsc` e build; verificação visual e de som no navegador.
