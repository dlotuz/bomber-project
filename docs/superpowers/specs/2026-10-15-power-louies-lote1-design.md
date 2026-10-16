# Visual Power, etapa C: Louies do Power, lote 1

Branch `power-bomber`. Data: 2026-10-15. Continua as etapas A e B (`2026-10-14-power-classica-design.md`,
`2026-10-15-power-partida-completa-design.md`).

## 1. Objetivo

Na fase Clássica PB, os ovos dão só Louies do Power, um por vez, com a habilidade no botão Y. Lote 1:

| Louie | Tipo | Habilidade (Y) |
|---|---|---|
| Azul (Kerooi) | 0x11 | soca a bomba à frente (como o tipo 9 do SB4) |
| Rosa (Hanerooi) | 0x12 | pula 2 casas por cima de 1 obstáculo; vulnerável na preparação, invencível no ar; destino sólido (não bomba) = pula no lugar |
| Verde (Marooi) | 0x13 | rola na direção da face até não conseguir andar, sem controle, pegando itens |
| Amarelo (Galooi) | 0x14 | chuta o bloco destrutível da frente: desliza até bater; bloco que bate em outro bloco passa o embalo; o item escondido vai junto; bomba na frente = chuta a bomba |
| Roxo (Magicalooi) | 0x15 | todas as bombas disponíveis em linha (como o tipo C do SB4) |

Também corrige o defeito da etapa B: na Clássica PB a montaria não era desenhada.

Fora do escopo: os 12 Louies restantes (lotes 2 e 3); IA para Rosa, Verde e Amarelo (a CPU monta e anda, sem usar o Y).

## 2. Regras (núcleo)

- `Rules.louies` (padrão false), ligado em `configFromSetup` quando a fase da interface é a Clássica PB. Vale para jogo
  local, `?quick` e sala online sem mudar o servidor (as regras saem da fase do lobby).
- Sorteio do ovo com `louies`: `rnd(5)` entre os 5 tipos. O ovo na grade guarda o tipo em 4 bits (`0x0970 + n`):
  com `louies`, `n` 1..5 = Louie `0x10 + n`.
- Um Louie por vez: montado, pisar em ovo não faz nada (o ovo fica). Sem reservas.
- Hit montado, tempos de montar/desmontar e invencibilidade: os do SB4 (montar 43, desmontar 52, invencível 32).
- Números calibrados (o Power não publica): Rosa = preparação 8 ticks + 24 no ar, pico de 20 px; Verde = 4 px por tick;
  Amarelo = bloco a 4 px por tick.
- Estado novo é JSON simples (hash do online): `MountRider.louieT` (tick do último Y), `MountRider.jump`
  `{ t0, from, to }`, `MountState.sliders` `[{ cell, dir, off, item }]`.

## 3. Arte e som (pacote v3)

- Folhas `spr_s_nlouie_{blue,pink,green,yellow,purple}` (574×328, células de 41×41, 14 colunas × 8 linhas; linhas 0–3
  = baixo, direita, cima, esquerda; col 0 parado, 1–4 andando, 5 no ar, 6 agachado, 9–13 habilidade). Âncora da célula
  ≈ (20, 32) no centro da casa.
- Cabeça do bomber montado: células (8,6) baixo, (9,6) direita, (8,7) cima, (9,7) esquerda da folha do bomber, com a
  célula do bomber em (+4+dx, +9+dy) da célula do Louie, dy −22 (baixo), −20 (lados), −18 (cima), dx ∓3 nos lados.
  Olhando para cima, a cabeça vai na frente do Louie; nas outras direções, atrás.
- Ovo `spr_egg` (8 quadros), chocar `spr_picked_egg` (5), nocaute `spr_louie_knockout` (quadro = Louie; 0 = clarão
  branco), alma `spr_louie_soul` (8).
- Sons: chocar `rooey`, grito por cor ao ficar pronto `rooey_call_<cor>`, pulo `rooey_jump`, chute `rooey_kick`,
  rolada `rooey_run`, nocaute `rooey_death`.

## 4. Testes

Sorteio com e sem `louies`; um Louie por vez; cada habilidade (soco, linha, rolada até parar, pulo por cima de bloco e
pulo no lugar, invencibilidade no ar, bloco deslizando com o item, reação em cadeia, chute de bomba); determinismo;
desenho do montado no desenhista Power; sons dos eventos de montaria; suíte inteira, `tsc`, build e verificação visual.
