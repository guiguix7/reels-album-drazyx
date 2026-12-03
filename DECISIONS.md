# DECISIONS — Linha de performance

## 1. Eixo de otimização
Não se trata de remover funcionalidades criativas, mas de reduzir o custo de execução
(GPU, CPU e memória) mantendo comportamento visual e qualidade de exportação.

## 2. Perfis de renderização (Fase 2–5)
- **Não há um único perfil para todos.** O sistema combina escolha explícita do usuário
  com detecção automática de capacidade.
- Os perfis `auto`, `performance`, `balanced`, `quality` e `export` cobriram escala,
  amostragem de MSAA, tipo de target (half-float/byte), habilitação do FinishPass e
  antialiasing.
- A **qualidade de exportação sempre permanece cheia**; a adaptação só age no preview
  (e nunca diminui a resolução do arquivo de vídeo).

## 3. Detecção de dispositivo (Fase 5)
- O app não impõe limites arbitrários: lê apenas indícios (`deviceMemory`,
  `hardwareConcurrency`, `maxTextureSize`, suporte a WebGL2, half-float, amostragem),
  usados para definir um perfil padrão razoável quando o usuário pede `auto`.
- O tipo `Navigator.deviceMemory` é acessado por `typeof === 'number'`, e o módulo
  `device-performance` encapsula a leitura de maneira type-safe.

## 4. Pass de acabamento (Fase 2)
- **FinishPass** é reconfigurável: amostragem de render target, tipo de target e
  habilitação do shader de acabamento. Quando desabilitado, o motor renderiza a cena
  direto no canvas.
- Isso permite degradar GPU durante edição e aplicar qualidade cheia apenas no
  export.

## 5. Context loss WebGL (Fase 2)
- `webglcontextlost` para o loop e tenta reconstruir renderer + FinishPass no
  `webglcontextrestored`, sempre com comportamento gracioso (não quebra o app).

## 6. Análise de áudio (Fase 3)
- Um único cache compartilhado por **URL + buckets** decodifica o arquivo local uma
  vez e serve picos da waveform e rítmo a partir do mesmo decode.
- `clear()` invalida o cache e revoga o object URL, evitando decodificações
  duplicadas e memory leaks.

## 7. Gravação longa (Fase 4)
- O app não “desliga” a gravação longa; adiciona um **preflight** que estima tamanho
  e memória, e adverte com o store. O usuário decide se segue com a resolução cheia
  ou reduz.
- **OPFS** é opcional e opt-in; nunca ativado automaticamente.

## 8. Tratamento de perda de contexto e visibilidade
- Durante a perda de visibilidade, o engine mantém estado, não impede o retorno.
- A perda de contexto não apaga o app; tenta restaurar.

## 9. Regra de commit
- Sempre rodar lint, typecheck, testes e build antes de qualquer commit.
- Nunca afirmar métrica sem medida; sempre registrar àquela execução específica.

## 10. Documentação
- `docs/performance/PERFORMANCE_BASELINE.md` (baseline)
- `docs/performance/PERFORMANCE_OPTIMIZATION_REPORT.md` (evolução, medidos)

## 11. Composição independente por formato (2026-11-26)
- `config.elements` continua sendo a composição ativa; `elementsByAspect` guarda
  os layouts de 16:9, 9:16 e 1:1 sob a mesma identidade de elementos.
- Chave ausente significa “ainda não inicializado” e é semeada com a composição
  atual na primeira troca; array vazio é escolha explícita do usuário e é
  preservado. Assim, trocar de formato nunca sobrescreve um layout existente.
- Copiar e restaurar são ações explícitas no painel de composição; não há
  sincronização automática entre formatos.
- Coordenadas permanecem normalizadas em porcentagem, independentes de pixels e
  do zoom do preview.

## 12. Espectro 2D
- O espectro é um elemento próprio (`spectrum`), renderizado com planos em
  `InstancedMesh`, sem extrusão, perspectiva ou profundidade.
- Os templates `FFTBars` e `SpectrumRing` também usam `PlaneGeometry`; a leitura
  de áudio continua vindo do mesmo `AudioEngine`, sem um segundo analisador.
- A amostragem (faixas, sensibilidade, suavização, mínimo/máximo) é uma função
  pura testável, separada do objeto Three.js.

## 13. Largura de texto editável
- O limite de 60% da altura do palco existe para a tipografia dos templates e
  permanece neles. Elementos editáveis usam `allowWide`, pois a largura numérica
  do inspetor é a fonte de verdade da composição.

## 14. Seed nativo na primeira troca de formato (2026-11-29)
- Uma proporção ainda não customizada recebe a **geometria nativa** dos tipos
  (não uma cópia achatada da proporção atual). Ids, textos, cores e estilos são
  preservados; a partir daí cada formato é independente.
- Copiar um layout existente continua sendo uma ação explícita no inspetor.

## 15. Template BASE LIVRE
- Todos os layouts T1–T8 assam capa, textos e/ou player. Para permitir uma
  composição 100% em Elementos, foi adicionado `blank`, só com fundo neutro.
- A galeria separa “Base para compor” de “Layouts” e “Estilos”, sem alterar a
  lista de oito layouts nem o storyboard.

## 16. Player editável
- O painel do player é desenhado primeiro (`renderOrder` menor) e os conteúdos
  depois; `depthWrite:false` fazia o painel cobrir o título.
- A trilha usa a cor de destaque com opacidade baixa (não a cor do painel).
- Botão play/pause, capa, tempo, tamanho de capa/botão e cor do botão são
  propriedades do elemento, com defaults retrocompatíveis via normalização.

## 17. Formas 2D
- O raio/borda são desenhados numa textura com a proporção do elemento; uma
  textura quadrada esticada transformava cantos circulares em elipses.
- A textura é limitada a 2048 px de largura para não gastar memória em formas
  muito largas.

## 18. Espectro do player = espectro dos Elementos (2026-11-29)
- O painel do T5 usa `FlatSpectrum`, o mesmo renderizador do Elemento Espectro.
- Motivo: o `FFTBars` dos templates alterava opacidade e escala global a cada
  frame; no painel pequeno isso lia como piscada e barras irregulares.
- O espectro agora tem opacidade estável, baseline fixa e interpolação entre
  bandas. Áudio sem sinal zera as barras, sem seno artificial.

## 19. Atmosfera reativa no T5
- Poeira em profundidade e dois arcos orbitais atrás da capa usam os sliders já
  existentes (Partículas, Glow, Intensidade, Bass, Paleta).
- A poeira não é aleatória por frame: semente fixa + drift por delta time,
  então preview e exportação mostram o mesmo campo.
- O player mantém acento violeta misturado à paleta para a barra de progresso
  não desaparecer em capas dessaturadas.

## 20. Acabamento estável
- Glitch só em transientes fortes e com deslocamento reduzido; chroma menor;
  scanlines fixas. O objetivo é textura, não sensação de falha/piscada.

## 21. Export offline em MP4
- O caminho principal não usa mais `MediaRecorder`: WebCodecs codifica H.264/AAC e o muxer
  Mediabunny grava MP4 `faststart` com duração, taxa de frames e metadados.
- Os frames são desenhados em timestamps fixos (`renderExportFrame`), com `dt = 1/fps`. Isso torna o
  export determinístico e independente de aba visível/rAF, além de mais rápido que tempo real.
- A análise do áudio também é offline (FFT sobre o PCM do trecho), mantendo o mesmo `AudioFrame`
  consumido pelos templates.
- `StageRecorder`/`MediaRecorder` permanece apenas como fallback para navegador sem WebCodecs.

## 22. Títulos e duração no arquivo
- O MP4 recebe `title`, `artist`, `album`, `comment` e data; o painel mostra esses campos e o nome
  final antes de exportar.
- A duração vem do número de frames e do buffer de áudio, não de um relógio de parede. O `ffprobe`
  encontra `duration`, `avg_frame_rate` e `nb_frames` — o `.webm` antigo não tinha nenhum deles.

## 23. Batch sem requestAnimationFrame
- O batch aplica `applyProjectConfig()` direto na engine em vez de esperar dois frames do React.
- Motivo: com a aba oculta o rAF pausa, e a fila ficava presa em “Na fila” antes do primeiro job.
- O MP4 offline não usa rAF, então o lote continua com a aba em segundo plano.

## 24. Validação de exportação
- Dimensões e áudio foram conferidos fora do estado interno do app: `<video>`
  para `videoWidth`/`videoHeight` e `decodeAudioData` para canais/duração.
- `ffprobe` não está disponível no ambiente; essa limitação está registrada no
  relatório de QA em vez de ser tratada como verificação completa.
