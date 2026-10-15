# Visual Power, etapa B (partida completa): plano de implementação

> Executado em sequência nesta sessão (superpowers:executing-plans), com TDD por tarefa e commit ao fim de cada uma.

**Objetivo:** HUD, itens, faixas, sons e música do Power na fase Clássica PB.
**Spec:** `docs/superpowers/specs/2026-10-15-power-partida-completa-design.md`
**Restrições:** as da etapa A (`2026-10-14-power-classica.md`): núcleo intocado, PT-BR, commits `feat(power): ...` com
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, sem dependências novas, sem push. Falhas pré-existentes:
`tests/hdart/catalog.test.ts` e `tests/core/ai/sim.test.ts`.

## Tarefa 1: conversor e pacote v2

- `web/scripts/power-pack/build.mjs`: segunda pasta de entrada (jogo: argumento 2 ou `POWER_JOGO`, padrão
  `D:/Downloads/powerbomberman078c`). Novas tiras: `hud.png` (320×24), `relogio.png` (14 × 16×16), `digitos.png`
  (12 × 8×8), `itens.png` (128 × 16×16), `moldura.png` (7 × 16×16), `surge.png` (6 × 24×24), `pega.png` (14 × 16×32),
  `item-queima.png` (8 × 16×32), `hurry.png` (5 × 36×48), `time-up.png` (256×128). Sons copiados para `som/` com nome
  estável (`som/<nome>.wav|ogg`); músicas com `{ arquivo, inicio, fim }` em segundos (taxa lida do cabeçalho Ogg).
  `pacote.json` versão 2.
- Teste `web/tests/power/pack-files.test.ts`: tamanhos de todas as tiras, todos os sons do mapa existem, laço da
  música de batalha = 8333/32000 s … 1072203/32000 s (ou a taxa real do arquivo).

## Tarefa 2: pacote em tempo de execução

- `web/src/render/power/pack.ts`: `PowerPack` com as tiras novas cortadas em quadros; `sounds` e `music` do
  `pacote.json` guardados para o áudio; versão 2.
- Testes: `stripRects` já coberto; o teste da batalha (`battle-power.test.ts`) usa o pacote falso com os campos novos.

## Tarefa 3: itens, coleta, HUD e faixas

- `web/src/render/power/items.ts`: `powerItemFrame(id)`, `drawPowerItems(ctx, round, pack, fx)` (grade, ovos, voando,
  surgimento nos 18 primeiros ticks da casa, moldura girando a cada 4 ticks), `PowerFx` + `powerFxUpdate(fx, round, ev)`
  (coleta: efeito na casa do jogador por 14 ticks).
- `web/src/render/power/hud.ts`: `drawPowerHud(ctx, round, pack, crowns)` e `drawPowerBanners(ctx, pack, banners)`.
- `draw.ts`: `POWER_SKIP` com `items`, `eggs`, `hud`; queima de item com `item-queima`.
- `screens/battle.ts`: estado `PowerFx`, atualização com os eventos, HUD e faixas na base de 320; as faixas do SB4 não
  saem na fase Power.
- Testes: `tests/power/items.test.ts`, `tests/power/hud.test.ts` (contexto falso).

## Tarefa 4: áudio

- `web/src/audio/power-audio.ts`: `SamplePlayer` (interface), `PowerAudio` (eventos → sons; `music(id)`/`voice(id)`
  devolvem se trataram; morte com som e voz atrasados como hoje).
- `web/src/audio/sample-player.ts`: tocador WebAudio (contexto próprio criado no 1º gesto, decodifica sob demanda,
  laço da música, volume).
- `app/audio.ts`: `setPowerAudio`, `setPowerStage`; roteamento de eventos, música, voz, fade, stop e volume.
- Ligações: `main.ts` (cria o tocador, gesto, volume), `screens/battle.ts`, `screens/stage.ts`, `net/online.ts`
  (`setPowerStage`).
- Testes: `tests/power/power-audio.test.ts`, `tests/power/director-power.test.ts`.

## Tarefa 5: verificação

- Suíte inteira, `tsc`, build. Capturas da partida (itens, HUD, hurry) e checagem no navegador de que os arquivos de
  som carregam sem erro.
