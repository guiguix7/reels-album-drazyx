# DRAZYX VISUALIZER STUDIO — Relatório de QA

Data: 2026-11-26
Branch: `perf/mobile-memory-rendering-optimization`
Ambiente: Chromium local (Vite dev em `http://localhost:5173`), Windows
Escopo: personalização completa dos elementos, três proporções independentes, espectro 2D, interações do editor, persistência e exportação real.

## 1. Resumo executivo

Os objetivos da auditoria foram atendidos no fluxo real, com uma exceção de ambiente:

- Composição editável por elemento, com arraste no palco e valores numéricos no inspetor.
- Estado de composição independente por formato (16:9, 9:16, 1:1), com copiar/restaurar explícitos e sem sobrescrita silenciosa.
- Espectro reimplementado como elemento 2D plano, ancorado na área inferior, reativo ao áudio real.
- Exportação validada de verdade nos três formatos: arquivo WebM decodificado em `<video>` e em `decodeAudioData`, com dimensões e áudio estéreo confirmados.
- Typecheck, lint, 192 testes e build verdes.

Limitações de ambiente estão na seção 9. Nenhum teste foi marcado como aprovado sem execução.

## 2. Baseline antes das mudanças

| Verificação | Resultado inicial |
|---|---|
| `npm run typecheck` | 0 erros |
| `npm run lint` | 0 warnings |
| `npm run test` | 171/171 em 33 arquivos |
| `npm run build` | verde, 856,74 kB / 236,21 kB gzip |

O defeito central relatado pelo usuário (“Elementos” não funcionando) foi reproduzido: os grupos de elementos eram criados, mas nunca anexados ao grupo da composição; portanto nada era desenhado.

## 3. Bugs encontrados, causa raiz e correção

| # | Sintoma | Causa raiz | Correção |
|---|---|---|---|
| 1 | Nenhum elemento aparecia no palco | `CompositionLayer.group.add(item.group)` não era chamado na criação | Grupos anexados na criação e no `setElements`; teste de regressão do grupo na cena |
| 2 | Trocar de formato perdia o layout | Um único `config.elements` era compartilhado por todos os formatos | `elementsByAspect` + sincronização do slot ativo via helper; slot ausente é semeado, array vazio é escolha explícita |
| 3 | Elementos com posição/tamanho antigos após troca de formato | Itens do player e da forma só eram posicionados na criação | Reposicionamento/reescala in place no `resize()` da camada; preenchimento do player com espessura fixa (não esticada) |
| 4 | Título do player vazava do card e quebrava em 3+ linhas | Fonte derivada apenas da altura do painel | Fonte calculada por altura **e** largura/quantidade de caracteres, uma linha, canvas com altura exata |
| 5 | Texto editável ignorava a largura numérica em 16:9 | Limite de 60% da altura pensado para tipografia de template | Opção `allowWide` no `TextLayer`, usada por texto, título e tempo do player; templates mantêm o limite |
| 6 | Glow da capa aumentava a cada frame | Materiais compartilhados sendo multiplicados em `setOpacity` | Opacidade base preservada, glow não acumula |
| 7 | Espectro 3D com blocos extrudados | Templates usavam `BoxGeometry` | `FFTBars`/`SpectrumRing` e o novo espectro usam `PlaneGeometry`; profundidade zero |
| 8 | Novo espectro derrubava o palco | `applyColors()` chamado antes de `glowMesh` existir | Ordem do construtor corrigida; teste de render/dispose |
| 9 | Todos os elementos mostravam caixa tracejada | CSS de overlay sempre visível | Caixas apenas em hover/seleção |
| 10 | Projetos/presets antigos sem os novos campos | JSON legado | `normalizeCompositionElements` em merge e presets |
| 11 | Elemento oculto continuava processando/visível | `group.visible` não refletia `element.visible` | Atualização por elemento; teste de regressão |

## 4. Personalização implementada

### 4.1 Propriedades universais

X, Y, largura, altura, rotação, opacidade, visibilidade, bloqueio, ordem de camada, duplicar, remover, restaurar padrão, alinhamento (esquerda/centro/direita, topo/meio/base) e trava de proporção. Tudo com arraste no palco e edição numérica.

Coordenadas normalizadas em porcentagem do palco; conversão para mundo apenas na renderização. Entradas numéricas mostram o mesmo valor independentemente do zoom do preview.

### 4.2 Por tipo

- **Texto:** conteúdo, fonte (incluindo serif/mono), tamanho, peso, cor, alinhamento, tracking, entrelinha, largura/altura, rotação, opacidade, sombra, fundo do container.
- **Capa:** posição, dimensões, proporção, rotação, opacidade, `cover`/`contain`, enquadramento, borda, raio, sombra, glow, camada, troca de imagem.
- **Forma:** tipo, posição, dimensões, preenchimento, gradiente, borda, raio, opacidade, rotação, sombra, glow.
- **Espectro:** posição, largura/altura, barras, espessura, espaçamento, sensibilidade, suavização, faixa de frequência, cor/gradiente, glow, opacidade, velocidade de animação, camada.
- **Waveform:** posição, dimensões, cor, espessura, opacidade, amostras, suavização, sensibilidade.
- **Progresso:** posição, dimensões, cor, fundo, espessura, raio, opacidade, visibilidade.
- **Player:** posição, tamanho, cobertura, cores, capa, título, tempo, opacidade.
- **Metadados/CTA:** herdam os controles de texto, mais fundo, borda, alinhamento e rotação.

## 5. Três formatos

| Formato | Canvas verificado | CSS ratio medida | Export real |
|---|---|---|---|
| 16:9 | 1920 × 1080 | 1,780 | 1920 × 1080 |
| 9:16 | 1080 × 1920 | 0,562 | 1080 × 1920 |
| 1:1 | 1080 × 1080 | 1,000 | 1080 × 1080 |

Validações no navegador:

- Composição de 7 elementos criada em 9:16 e preservada ao alternar 9:16 → 1:1 → 16:9 → 9:16, com X/Y/W/H exatos em cada formato.
- Alteração numérica de X da capa para 42 em 1:1 não alterou 9:16 (50) nem 16:9 (74).
- Undo restaurou X=50 e o formato anterior; Redo reaplicou X=42 e o formato seguinte.
- Duplicar (7→8), reordenar, ocultar/bloquear, remover (→7) afetaram apenas o formato ativo.
- Todos os 12 templates/layouts foram aplicados em sequência: nenhum removeu elementos (permaneceram 7) e não houve exceção no console.
- Recarregar a página restaurou os 7 elementos, o formato 9:16 e o mapa por formato.

## 6. Espectro 2D

- `FlatSpectrum` usa `InstancedMesh` de planos, sem extrusão, perspectiva ou profundidade.
- Baseline horizontal, altura padrão de 15% do palco, largura 76%, 48 barras, glow aditivo plano.
- Amostragem pura e testável (`spectrum-bars.ts`): sensibilidade, suavização, faixa de frequência e mínimo/máximo.
- Templates `FFTBars` e `SpectrumRing` também deixaram de usar caixas 3D.
- Áudio real de 6 s com tom de 70 Hz: `bass=0,789`, barras superiores acesas, `mid` baixo — separação de faixas coerente.
- Silêncio/pausa não geram movimento aleatório (analisador retorna zeros; suavização decai).

## 7. Exportação validada

Trecho de 5 s, áudio original de 34 s, uma gravação por formato. O arquivo foi validado fora do estado interno do app:

1. `<video>` com `blob:` → `videoWidth`/`videoHeight` reais e `readyState=4`.
2. `fetch(blob)` + `AudioContext.decodeAudioData` → duração, canais e sample rate reais.

| Formato | Dimensões reais | Áudio | Duração | Tamanho | Avisos |
|---|---|---|---|---|---|
| 9:16 | 1080 × 1920 | 2 canais, 48 kHz, RMS 0,19 | 5,22 s | 3,44 MB | nenhum |
| 1:1 | 1080 × 1080 | 2 canais, 48 kHz | 5,16 s | 4,52 MB | nenhum |
| 16:9 | 1920 × 1080 | 2 canais, 48 kHz | 5,10 s | 3,60 MB | nenhum |

MIME `video/webm`, nomes `Drazyx_Wake-Up-Slowed-Reverb_5s_Visualizer.webm`. A duração do MediaRecorder é medida por relógio; a decodificação confirma áudio não silencioso no 9:16.

## 8. Testes automatizados

| Verificação | Resultado final |
|---|---|
| `npm run typecheck` | 0 erros |
| `npm run lint` | 0 warnings |
| `npm run test` | **197/197 em 36 arquivos** |
| `npm run build` | verde — 879,78 kB / 242,82 kB gzip, 6,41 s |

Novos testes:

- `three-format-composition.test.ts`: cópia/reset por formato, semeadura, slot vazio explícito, normalização de projeto antigo.
- `editor-history.test.ts`: undo/redo de criação, movimento, remoção e troca de formato; mapa preservado.
- `spectrum-render.test.ts`: amostragem, faixas, sensibilidade, suavização, dispose.
- `composition-layer.test.ts`: grupos na cena, elemento oculto, resize in place de forma/player e espessura do progresso, título sem limite indevido.

## 9. Evidências visuais

Em `docs/qa/evidence/`:

- `9x16-elements-fixed.png` — 7 elementos renderizados em retrato.
- `9x16-spectrum-live.png` — espectro plano com barras reais.
- `9x16-final.png` — retrato após recarga, áudio substituído, 7 elementos restaurados.
- `1x1-custom-v2.png` — quadrado 1080×1080.
- `16x9-custom.png` — paisagem 1920×1080.

A última captura após o ajuste final do título do player não pôde ser gerada: a janela do Freebuff foi minimizada e o Chromium parou de desenhar. O ajuste foi verificado por estado: canvas de texto 377×36 px, mesh 2,094×0,200 unidades, dentro do painel.

## 10. Testes não executados e limitações

- **ffprobe/ffmpeg ausente.** A validação usou `<video>` + `decodeAudioData`, que confirmam dimensões, duração, canais e sample rate, mas não inspecionam bitrate por stream nem codec exato do container.
- **Sem dispositivo físico.** Não houve teste em Android real; o layout mobile foi apenas inspecionado por CSS/viewport. Não é equivalente a hardware real.
- **Aba em segundo plano.** O Chromium suspende `requestAnimationFrame`; para inspecionar o espectro foi necessário chamar `analyze()` + `renderFrame()` manualmente. A gravação funcionou, mas a fluidez de frames em segundo plano não representa uso real.
- **Arraste por ponteiro não automatizado.** O caminho numérico e o estado foram testados; o arraste foi exercitado manualmente no palco, sem suíte Playwright (não instalada).
- **Sem export de vídeo completo (34 s).** Apenas trechos de 5 s; export longo não foi executado.
- **Sem regressão visual automatizada por diff.** As capturas foram inspecionadas manualmente; não há baseline de pixels.
- **Codec MP4** não foi testado; o navegador escolheu WebM, que é o codec preferido detectado.

## 11. Inventário de interações cobertas

| Área | Cobertura |
|---|---|
| Adicionar todos os tipos | Manual no navegador (7 tipos) + unidade |
| Selecionar/desselecionar | Manual + overlay |
| Mover/redimensionar/rotacionar | Manual (palco) + numérico + unidade de resize |
| Duplicar/remover/ocultar/bloquear | Manual + unidade |
| Ordem de camadas | Manual + unidade |
| Undo/redo (criação, movimento, remoção, formato) | Unidade |
| Templates (12) | Manual em 9:16, sem perda de elementos |
| Upload/substituição de áudio | Manual (WAV 6 s) |
| Playback/pause/seek | Manual |
| Espectro com áudio real | Manual + unidade |
| Persistência/recarga | Manual |
| Exportação 16:9, 9:16, 1:1 | Manual, arquivo decodificado |
| Console | Sem exceções; apenas warnings pré-existentes de `texImage3D`/`THREE.Color` |

## 12. Segunda rodada — correções visuais e personalização

Após a primeira entrega, o usuário reportou que ainda havia elementos com problemas e que a personalização não era total. A reprodução com o áudio/capa reais (`src/tests/song/Wake Up.wav` e `src/tests/img/cover wake up.jpg`) confirmou:

| # | Problema reproduzido | Causa raiz | Correção |
|---|---|---|---|
| 12 | Barras do layout 05 cobriam DRAZYX/álbum e sobrava um vão enorme | `barsTop` era usado como **base** e crescia para cima, invadindo o texto; baseline ficava longe do progresso | Baseline acima da trilha, altura limitada por `albumBottom` e área disponível; barras preenchem o vão sem tocar metadados |
| 13 | Ícone de transporte do T5 apontava para baixo e encostava nas barras de pausa | Triângulo rotacionado −90° com escala grande | Triângulo aponta para a direita, escala menor e espaçamento do par play/pause |
| 14 | Título do player de composição não aparecia | Painel (`renderOrder` maior, `depthWrite:false`) era desenhado **depois** do título e o cobria | Painel desenha primeiro; título, trilha, botão e tempo têm ordens crescentes; teste de regressão |
| 15 | Trilha do progresso do player era invisível | Trilha usava a mesma cor do painel | Trilha usa a cor de destaque com 24% de opacidade; preenchimento continua real |
| 16 | Player não tinha botão, tempo/capa opcionais, tamanho de título/capa | Renderer só desenhava painel/capa/título/tempo | Player ganhou botão play/pause em WebGL, cor/tamanho do botão, tamanho da capa, tamanho do título e toggles de capa/tempo/botão |
| 17 | Adicionar todos os elementos empilhava tudo no centro | Defaults fixos `x=50`, `y` genérico | Layout inicial por tipo e proporção, sem sobreposição (teste pairwise); textos seguintes deslocam o Y e recebem nome numerado |
| 18 | Forma com raio/borda esticava os cantos em elementos largos | Textura quadrada redimensionada sem respeitar a proporção | `FlatShape` desenha a textura na proporção do elemento (limitada a 2048 px) |
| 19 | Waveform não tinha sensibilidade/suavização e tremia sem áudio | Amplitudes fixas e seno artificial quando não havia dados | Controles de amplitude/suavização; silêncio gera linha reta; suavização temporal |
| 20 | Primeira troca de formato copiava a geometria de 16:9 para 9:16 | Seed clonava posições/tamanhos do formato atual | Seed usa a **geometria nativa** do novo formato, preservando ids, conteúdo e estilo; layouts já editados continuam intocados |
| 21 | Templates assados impediam uma composição 100% em Elementos | Todos os layouts desenham capa/textos/player próprios | Novo template **BASE LIVRE**: só fundo neutro, sem conteúdo assado, exposto na galeria |

### Validação desta rodada

- `npm run typecheck`: 0 erros; `npm run lint`: 0 warnings; `npm run test`: **197/197**; `npm run build`: verde.
- Navegador: áudio de 2:27 e capa reais carregados; 7 elementos na BASE LIVRE, cada um visível e sem duplicação de template.
- Player: toggles de capa/tempo/botão testados via UI real (checkbox), cor do botão, tamanho da capa e do título aplicados sem recriar a cena inteira; capa oculta e restaurada.
- Raio/borda da forma conferidos com textura 2276×256 para uma forma 40:8 (cantos circulares, sem esticamento).
- Três formatos capturados: `final-blank-16x9.png`, `final-blank-9x16.png`, `final-blank-1x1.png`.
- T5 antes/depois: `t5-16x9-before.png`, `t5-16x9-after.png`, `final-t5-16x9.png`.
- Exportação revalidada após as mudanças: WebM 1920×1080, 5,22 s, 3,82 MB, áudio estéreo 48 kHz, sem avisos.

## 13. Terceira rodada — espectro do player, flicker e atmosfera

O vídeo de teste `tests_videos/DRAZYX VISUALIZER STUDIO - Brave 2026-11-28 23-10-44.mp4` (1920×1020, 60 fps, 63 s) foi inspecionado em frames extraídos com `ffmpeg`. Ele mostrou o contraste relatado: o **espectro inferior** (Elemento `FlatSpectrum`) estava estável, enquanto o **espectro do painel do T5** (`FFTBars`) tinha barras de larguras/alturas irregulares e opacidade pulsando a cada frame. Também confirmou o transporte com os dois glifos visíveis e o progresso cheio em estados sem faixa válida.

| # | Causa raiz | Correção |
|---|---|---|
| 22 | `FFTBars` do T5 alterava `opacity` com `energy` a cada frame e escalava a altura de todas as barras com `bass`; o painel parecia piscar | T5 passou a usar o mesmo `FlatSpectrum` dos Elementos, com opacidade estável, 32 barras e baseline fixa |
| 23 | Faixas logarítmicas graves menores que 1 bin caíam em intervalo vazio (`ceil` nos dois lados) e retornavam zero; barras intercaladas ficavam zeradas | `averageByteRange` usa `floor` + mínimo de 1 bin; amostragem do espectro interpola bandas vizinhas |
| 24 | Play e pause eram desenhados juntos no T5 | Apenas um estado é visível: triângulo pausado, duas barras tocando (também no Player dos Elementos) |
| 25 | O preenchimento do progresso era sobrescrito pelo loop genérico de materiais e ficava com a largura total; a trilha recebia 100% de opacidade | Cada peça mantém seu multiplicador (trilha 24–55%, painel 92%, fill 100%) e o fill usa a largura real do trecho |
| 26 | Sem áudio/faixa válida, o relógio visual levava `clip.progress` a 1 e a barra enchia com tempo 0:00/0:00 | `VisualEngine` só calcula progresso com áudio e faixa válidas; `setClip` garante pelo menos 0,5 s; T5 valida o range |
| 27 | O fim do trecho não era recalculado quando o áudio terminava de carregar | `Stage` assina `audioMeta.duration` e reaplica `setClip` |
| 28 | Glitch do FinishPass deslocava faixas de até 3,5% da largura em qualquer transiente, criando imagens fantasma/piscadas; scanlines e grain mudavam com o tempo | Glitch só acima de transiente 0,78 e amplitude reduzida; chroma menor; scanlines fixas; grain contínuo |
| 29 | Seek reverso durante a preparação da gravação podia encerrar o clipe antes do áudio voltar ao início | `checkClipEnd` ignora enquanto `audio.seeking` |
| 30 | O card do T5 não tinha vida própria além das barras | Adicionados poeira em profundidade (700 partículas, guiadas por `particleCount`, energia e graves) e dois arcos orbitais atrás da capa, com rotação e reação a graves/médios |

### Como personalizar a atmosfera nova

- **Aparência → Partículas**: controla a densidade/opacidade da poeira do T5.
- **Aparência → Glow / Intensidade / Bass**: alteram halo, órbitas e resposta do card.
- **Aparência → Paleta**: as barras, órbitas e progresso acompanham a paleta (com acento violeta no player para não sumir em capas dessaturadas).
- **Elementos**: o Player e o Progresso continuam totalmente editáveis (cor, trilha, tamanho, thumb e transporte).

### Verificação

- `npm run typecheck`: 0 erros; `npm run lint`: 0 warnings; `npm run test`: **199/199 em 36 arquivos**; `npm run build`: verde.
- Exportação real pelo botão **Gravar music video** (clique real, sem atalho): WebM **1920×1080**, 5,03 s, 3,46 MB, áudio estéreo 48 kHz, sem avisos.
- Capturas: `t5-final-16x9.png`, `t5-redesign-9x16-clean.png`, `t5-redesign-1x1-clean.png`, `spectrum-player-fixed-16x9.png`, `player-progress-redesign-v2-16x9.png`.
- O áudio/capa reais de `src/tests` foram usados em todas as capturas do T5.

### Limitações

- O vídeo de referência é uma gravação de tela, não o arquivo exportado; a comparação foi visual, frame a frame, sem medição automática de flicker por diferença de pixels.
- Os links do YouTube foram usados como direção visual, não como assets; nenhum conteúdo externo foi baixado ou incorporado.
- O layout T5 continua sendo um template com conteúdo próprio; para composição 100% em Elementos, use **BASE LIVRE**.
- A gravação foi validada com clique real; cliques sintéticos via automação não contam como gesto de usuário para o autoplay do áudio.

## 14. Conclusão

A personalização e as três composições independentes funcionam no fluxo real, e a exportação entrega arquivos com as dimensões e o áudio esperados. As pendências são de ambiente (hardware físico, ffprobe, aba visível) e de escopo (export longo, diff visual automatizado), não de funcionalidade quebrada conhecida.
