# DRAZYX VISUALIZER STUDIO

Estúdio web local-first para criar visualizers musicais cinematográficos e gravar vídeos verticais
(9:16, 1:1 ou 16:9) com o áudio sincronizado. O primeiro preset é **Drazyx — WAKE UP (SLOWED + REVERB)**,
do álbum **MY MIRAGE (WAKE UP REMIXES)**.

Áudio e capa nunca saem do navegador: não há backend, upload, analytics ou chamada a API paga.

## Requisitos

- Node.js 18+ e npm.
- Navegador desktop atual: **Chrome ou Edge** (recomendado). Firefox e Safari têm suporte parcial a
  `MediaRecorder`/codecs e são tratados como compatibilidade progressiva.

## Instalação e execução

```bash
npm install
npm run dev      # abre em http://localhost:5173
```

Outros scripts:

```bash
npm run lint       # ESLint
npm run typecheck  # TypeScript estrito, sem emitir
npm run test       # Vitest (unitários)
npm run build      # build de produção em dist/
npm run preview    # serve o build
```

## Fluxo de uso

1. **Fonte** → carregue o áudio (MP3, WAV, OGG, M4A, AAC, FLAC) e a capa (JPG, PNG, WEBP, GIF, AVIF).
   Sem capa, o Stage usa uma arte padrão gerada localmente.
2. **Composição** → escolha um dos oito layouts (01 CENTERED HERO, 02 STEREO FRAME, 03 OFFSET CINEMA,
   04 EDITORIAL COVER, 05 ALBUM PLAYER SPLIT, 06 VERTICAL TOTEM, 07 SYMMETRIC SPECTRUM,
   08 MONOCHROME FOCUS) ou um dos estilos originais (MIRAGE, padrão, AFTERIMAGE, VOID, SPECTRUM).
   A troca é imediata e não perde o áudio carregado.
3. **Trecho do vídeo** → defina início e duração (máximo 45 s no social clip, mínimo 5 s), pela waveform ou pelos campos precisos. No modo Music video, a faixa inteira é permitida.
4. **Paleta** → as cores do vídeo saem automaticamente da capa (`Da capa`) ou você escolhe acento,
   secundária e brilho no modo `Manual`. `Extrair` recalcula a partir da capa atual.
5. **Visual / Tipografia** → intensidade, partículas, força do grave, brilho, grão, câmera (presets
   estática, dolly, pan, tilt, órbita e deriva), glitch e perfil de movimento; textos de artista, faixa,
   álbum, CTA e tagline — todo texto é desenhado dentro do canvas do Stage.
6. **Formato** → modo (Social clip ou Music video), proporção (9:16 padrão no social; 16:9 no music
   video), resolução e FPS (30 para export).
7. **Transporte** (barra inferior) → play/pause, seek, tempo atual e duração da faixa.
8. **Gravação** → `Gravar trecho` (ou `Gravar music video`) inicia a captura, para sozinha no fim do
   trecho/faixa e libera preview + download.

## Modos de produção

- **Social clip** — 9:16 ou 1:1, trecho de até 45 s, storyboard e presets rápidos. O padrão continua 30 s.
- **Music video** — 16:9, faixa inteira permitida (sem teto de 45 s), gravação longa e composição
  horizontal. O modo usa o arquivo de áudio como fonte de duração e progresso; trocar o áudio mantém a
  faixa inteira no modo completo.
- **Player opcional** — o elemento `Player` (biblioteca de composição) desenha capa, título, progresso
  real e tempo decorrido/total dentro do Stage. Arraste, redimensione e edite como qualquer elemento.
- **Câmera** — presets globais (estática, dolly in/out, pan, tilt, órbita, deriva) com força ajustável;
  `Do template` mantém a câmera original de cada composição.

## Recipes, storyboard e movimento

- **Recipes** aplicam um preset narrativo completo (hook, storyboard, layout, visual, movimento e copy):
  `ATMOSFERA` (30 s, MIRAGE/DREAM), `PROCESSO` (15 s, EDITORIAL COVER/CINEMATIC) e `COMUNIDADE`
  (15 s, ALBUM PLAYER SPLIT/PULSE). O resultado é um storyboard editável — nenhum vídeo é duplicado.
- **Storyboard** (`Ativar storyboard`) substitui o template fixo por cenas com papel, layout, transição,
  movimento e textos, sincronizadas com o tempo real do áudio. Presets de 15/30 s e geração automática
  usam envelope RMS, onsets e pico reais do trecho — nada é inventado. O playhead da timeline permite
  revisar cada cena antes de gravar.
- **Movimento** oferece sete perfis: DREAM, PULSE, CINEMATIC, FRAGMENT, ORGANIC, INTENSE e MINIMAL.
  A resposta vem de curvas por progresso, graves/transientes e uma seed determinística (o mesmo trecho
  gera o mesmo movimento). O toggle `Loop visual` fecha a composição no início do trecho, sem prometer
  loop do áudio.
- **Perfis de plataforma** (TikTok, Reels, Shorts) ajustam formato, resolução, FPS e CTA do projeto.
- **Batch Creator** gera de 3 a 5 peças em rotação recipe × layout e grava uma por vez com o mesmo
  pipeline do Stage + áudio real, devolvendo preview e download por job. A configuração original é
  restaurada ao fim.

## Projetos e Retention Lab

- **Projetos** são salvos no IndexedDB deste navegador (salvar/sobrescrever, carregar, duplicar, renomear
  e excluir). Áudio e capa não são persistidos: são Object URLs da sessão e precisam ser recarregados
  após abrir um projeto. `Exportar JSON`/`Importar JSON` levam a configuração entre navegadores, com
  schema versionado e merge de defaults para arquivos antigos.
- **Autosave** salva a configuração no `localStorage` 700 ms após cada alteração e a restaura ao reabrir
  (sem mídia). Se o armazenamento estiver cheio/bloqueado, o painel avisa e o JSON continua disponível.
- **Desfazer/refazer** cobre alterações de configuração — posição e tamanho de elementos, texto, camadas,
  cenas, template, paleta e formato — com snapshots coalescidos; `Ctrl/Cmd+Z` e `Ctrl/Cmd+Shift+Z`.
  Buffers de áudio/vídeo nunca entram no histórico.
- **Presets de marca** salvam paleta, visual, tipografia (escala, tracking, flags e CTA), template,
  aspecto, câmera e elementos editáveis; aplicar não troca artista/faixa/álbum do projeto atual.
- Cada gravação (individual ou job do lote) registra um **manifest** local com variante, hook, layouts,
  movimento, CTA, plataforma, resolução, FPS, duração e tamanho do arquivo.
- O **Retention Lab** aceita métricas digitadas ou um CSV com cabeçalho (`variante`/`label` e `views`;
  opcionais `views3s`, `tempomedio`, `saves`, `shares`, `cliques`, `notas`; separador `,` ou `;`).
  Retenção, saves, shares e cliques só são calculados com denominador real (views); sem views a taxa
  aparece como `—`. O tempo médio é ponderado por views. Não há coleta automática nem afirmação de
  causalidade.

## Performance e validação do export

- No preview, a resolução de render se adapta ao orçamento de frame (`draft`, `standard`, `export`,
  `lightweight`) para manter a reprodução fluida; a gravação sempre usa a resolução cheia configurada.
- Ao final da gravação, o arquivo é conferido: tamanho mínimo, formato/MIME × extensão, resolução e
  duração contra o trecho. Inconsistências aparecem como avisos no painel de gravação e não bloqueiam
  o download.
- A tipografia de todos os layouts é limitada a 60% da altura do palco, para que títulos e metadados
  mantenham a mesma hierarquia em 9:16, 1:1 e 16:9.
- **Elementos** adiciona camadas editáveis (texto, capa, forma, waveform, progresso) por cima do template. Arraste no Stage para mover, use as alças para redimensionar/rotacionar e o inspetor para tipografia, cor, opacidade e movimento. As camadas entram no vídeo gravado.
- Cada formato tem composição própria: em 16:9, MIRAGE/T6/T8 viram split editorial; em retrato, T4/T6
  empilham texto e arte e T2 troca as waveforms laterais por uma waveform larga.

Atalhos: `Espaço` = play/pause (quando nenhum campo de texto está focado). A gravação exige áudio
carregado e trecho válido.

## Como a gravação funciona

- **Padrão (MP4 offline):** o trecho é decodificado localmente, cada frame é renderizado em um instante
  fixo do áudio e codificado com WebCodecs em **H.264 + AAC**. O arquivo é montado com `mediabunny` em
  MP4 `faststart`, com duração e taxa de frames explícitas.
- O export **não depende de `requestAnimationFrame` nem de aba visível**: a renderização avança frame a
  frame, mais rápido que o tempo real quando o encoder de hardware acompanha.
- O áudio vem do PCM decodificado do trecho (não do monitor), então mudar o volume do monitor não altera
  o arquivo. Os frames de análise são gerados por FFT offline no mesmo contrato do preview.
- Metadados gravados no MP4: título da faixa, artista, álbum, CTA e data. O painel de gravação mostra o
  nome final, formato e duração antes de exportar para revisão.
- **Fallback:** navegadores sem WebCodecs usam `MediaRecorder` (`captureStream` + track de áudio), com
  MP4 quando disponível e WebM como último recurso. Nesse caminho a aba precisa ficar visível.
- O tempo do áudio é a fonte de verdade do progresso e do stop automático.
- Nome do arquivo: `Drazyx_Wake-Up_Slowed-Reverb_<Ns>_Visualizer.mp4`.
- Tracks, timers e Object URLs são liberados ao finalizar, cancelar ou desmontar.

## Paleta e ritmo

- **Paleta automática:** ao carregar a capa, ela é lida em 64×64 no canvas local; pixels transparentes,
  quase-pretos e cinzas são descartados, o restante é agrupado por matiz e a cor dominante vira o
  **acento** (clareada/escurecida para manter contraste no fundo escuro), a segunda matiz distante vira a
  **secundária** e o **brilho** é o acento clareado. Nada é enviado para fora do navegador.
- **Manual:** os três seletores de cor sobrescrevem a paleta; voltar para `Da capa` reaplica a última
  paleta extraída. Sem capa, vale a paleta Drazyx padrão (`#b84dff` / `#6b4a9f` / `#cf8aff`).
- **Ritmo:** após o áudio ficar pronto, o arquivo é decodificado localmente (`decodeAudioData`) e os
  primeiros 45 s viram um envelope de onsets (RMS + fluxo). Uma autocorrelação com prior em ~110 BPM
  estima o BPM, exibido no painel Fonte (ex.: `Ritmo detectado: 93 BPM`).
- **Pulso de batida:** `beatPhase`/`beatPulse` são derivados do tempo do áudio e do BPM — capa, anéis,
  barras e glow pulsam no tempo da faixa, inclusive durante a gravação. Sem BPM confiável, o movimento
  continua vindo das bandas e dos transientes (nada aleatório).
- A análise é opcional: se o navegador não decodificar o arquivo para análise, o app segue funcionando
  sem BPM.

## Formatos e limitações

- O formato principal é **MP4 (H.264/AAC)**, que carrega duração e taxa de frames no cabeçalho; é o
  caminho recomendado para TikTok, Reels e Shorts. WebM só aparece no fallback.
- O export offline exige WebCodecs com H.264/AAC (Chrome/Edge atuais). Sem isso, o app volta ao
  `MediaRecorder` e avisa que a aba precisa ficar visível.
- A gravação captura o Stage na resolução escolhida; GPUs fracas podem não sustentar 1080×1920 a 30 fps —
  use 720×1280.
- Fechar ou recarregar a aba durante a gravação descarta o arquivo.
- Arquivos de áudio/capa ficam apenas na sessão do navegador; nada é salvo em servidor.
- Se o navegador bloquear o áudio (autoplay policy), clique em play novamente: o `AudioContext` só é
  retomado por gesto do usuário.
- A gravação gera um arquivo por vez; o lote baixa um link por job (não há ZIP nem download automático
  em massa).
- O MP4 final é montado em memória até o download; faixas muito longas exigem RAM livre proporcional ao
  tempo e à resolução. Faixas de 8 min podem consumir centenas de MB.
- A exportação offline foi medida em clipes de 5 s, 10 s e 30 s; faixas de 8 min não foram executadas
  nesta rodada. O tempo cai com encoder de hardware, mas continua proporcional ao número de frames.
- A auditoria visual dos oito layouts foi feita em um contact sheet (`docs/qa/layouts-audit.jpg`),
  não em screenshots nativos por layout. Codecs não foram re-testados após essa revisão e não houve
  medição de performance em GPU fraca.
- Em máquinas sem WebGL o Stage não renderiza; não há fallback 2D implementado.
- O console do navegador pode exibir avisos do Three.js/WebGL sobre alfa em cores e `flipY` de
  texturas; eles não interrompem o preview nem a gravação.

## Estrutura

```
src/
  app/                  layout do estúdio (topbar, grid do Stage + painéis)
  components/editor/    painéis (Fonte, Template, Paleta, Trecho, Visual, Tipografia, Formato, Gravação)
  components/ui/        primitivas visuais (Panel, Slider, Segmented, ColorField, Button, Notice)
  features/project/     tipos, defaults do preset Drazyx e store Zustand
  features/audio/       AudioEngine (playback, AnalyserNode, bandas, transientes, relógio) + ritmo (BPM)
  features/palette/     extração de cores da capa e utilitários de cor
  features/storyboard/  hooks, cenas, presets e geração automática pelo áudio
  features/recipes/     recipes narrativos e aplicação ao projeto
  features/platform/    perfis TikTok/Reels/Shorts
  features/batch/       fila de variações e nomes dos arquivos do lote
  features/visualizer/  VisualEngine (Three.js), motion, performance, Stage, templates
  features/recording/   StageRecorder (MediaRecorder), validação do arquivo e fluxo
  features/persistence/ IndexedDB, import/export JSON e manifest por export
  features/retention/   métricas locais, CSV e taxas com denominador real
  lib/                  validação de arquivos, capacidades do navegador, formatação
  tests/                testes unitários Vitest + assets locais de teste
```

## Resolução de problemas

- **"O navegador não conseguiu decodificar este áudio"** → converta para MP3/WAV e tente novamente.
- **"A gravação terminou sem conteúdo"** → a aba provavelmente estava oculta ou o canvas parou de
  desenhar; mantenha a janela visível e tente de novo.
- **Sem áudio no arquivo** → verifique se o áudio toca no monitor antes de gravar; a track de gravação é
  criada a partir do mesmo `AudioContext`.
- **Preview travando** → reduza partículas/glow e use 720×1280.
