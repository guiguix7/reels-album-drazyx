# PROGRESS — Linha de performance (DRAZYX VISUALIZER STUDIO)

Última atualização: 2026-11-25 / 2026-11-29
Branch: `perf/mobile-memory-rendering-optimization`
Base: `feat/product-quality-improvements` HEAD `cebed56`

## QA de personalização e três formatos (2026-11-26)

Auditoria completa dos elementos, formatos independentes, espectro 2D e exportação.
Relatório detalhado: `docs/qa/QA_REPORT.md`.

- Composição independente por formato em `elementsByAspect`, com copiar/restaurar explícitos.
- 7 tipos de elemento editáveis por arraste e por valores numéricos (X/Y/W/H, rotação, opacidade, camada, bloqueio, duplicação, reset, alinhamento).
- Espectro reimplementado como `FlatSpectrum` 2D (planos, sem extrusão), reativo ao áudio real.
- Correções de causa raiz: grupos de elementos não anexados à cena, player/forma sem reescala, título do player vazando, largura de texto limitada, glow acumulativo, espectro 3D.
- Exportação real validada nos três formatos com `<video>` + `decodeAudioData` (dimensões, duração e áudio estéreo).

### Segunda rodada (2026-11-29)

- Layout 05: barras deixaram de cobrir artista/álbum; ícone play/pause corrigido.
- Player editável: título visível (ordem de render), trilha visível, botão play/pause real e controles de tamanho/cor/capa/tempo.
- Defaults por tipo e proporção, sem sobreposição; textos numerados e escalonados.
- Forma 2D com raio/borda proporcional ao aspecto do elemento.
- Waveform com amplitude/suavização e sem seno artificial no silêncio.
- Primeira troca de formato usa geometria nativa, preservando ids/conteúdo/estilo.
- Template **BASE LIVRE** para composição 100% pelos Elementos.
- Exportação revalidada: WebM 1920×1080, 5,22 s, áudio estéreo.

### Terceira rodada (2026-11-29)

- Espectro do painel do T5 trocado de `FFTBars` instável para o `FlatSpectrum` dos Elementos.
- Corrigidas barras zeradas intercaladas: faixas logarítmicas sub-bin agora leem pelo menos 1 bin e interpolam bandas.
- Player/Progresso: um único glifo de transporte, trilha e preenchimento separados, thumb e tempo corretos.
- Progresso sem áudio/faixa inválida permanece em zero; `Stage` reage à duração do áudio.
- Glitch/aberração/scanlines do FinishPass suavizados para eliminar faixas fantasma e piscadas.
- T5 ganhou poeira reativa (700 partículas) e arcos orbitais atrás da capa, guiados por Aparência.
- Seek reverso não encerra mais a gravação antes do áudio voltar ao início.
- Exportação real validada com clique real: 1920×1080, 5,03 s, estéreo, sem avisos.

### Quarta rodada — export offline em MP4 (2026-12-03)

- Export principal passou de MediaRecorder em tempo real para **WebCodecs H.264 + AAC** com muxer
  `mediabunny`, em MP4 `faststart`.
- Frames renderizados em instantes fixos (`renderExportFrame`), sem `requestAnimationFrame`, sem
  depender de aba visível e sem esperar a música tocar.
- Análise de áudio offline por FFT no mesmo contrato `AudioFrame` do preview.
- Duração, `avg_frame_rate` e `nb_frames` explícitos no container; metadados de título, artista,
  álbum e CTA.
- Painel de gravação mostra revisão de título/artista/álbum, nome do arquivo, formato e progresso %.
- Batch usa o mesmo exportador e aplica a configuração direto na engine; 3 jobs rodaram com a aba
  oculta, algo que o `requestAnimationFrame` anterior bloqueava.
- Perfil de export sem MSAA 4× e encoder em `latencyMode: 'realtime'` para encurtar faixas longas.

Números desta execução:

- `npm run typecheck`: 0 erros
- `npm run lint`: 0 warnings
- `npm run test`: **202/202 em 37 arquivos**
- `npm run build`: 1.145,71 kB / 311,14 kB gzip (5,14 s)

## Índice de fases

| Fase | Commit | Status | Principais alterações |
|---|---|---|---|
| 0 — Baseline | `a594f25` | ✅ concluída | baseline de build, tests e perfis; documentos de gargalos |
| 1 — Composição/atenção | `353618f` | ✅ concluída | atualização incremental da camada de compõe, rAF throttling no arraste |
| 2 — WebGL/GPU | `0a14d97` | ✅ concluída | RenderProfile (auto/performance/balanced/quality/export), FinishPass profile-aware, context loss listeners, economia por tempo de áudio |
| 3 — Audio/asset | `6c3c401` | ✅ concluída | cache compartilhado por URL+buckets, cache de picos/rítmo, clear() invalida |
| 4 — Gravação segura | `881bf57` | ✅ concluída | recording-preflight, warning no store, useRecordingFlow com aviso, OPFS opcional opt-in |
| 5 — Device profiles | (em andamento) | 🔨 em andamento | DevicePerformanceManager, UI de perfil, VisualEngine aplica perfil efetivo; iniciado, testes pendentes de integração |
| 6 — Startup/bundle | ⛔ não iniciada | – | aguardar conclusão da Fase 5 |
| 7 — Stress/regression | ⛔ não iniciada | – | aguardar conclusão da Fase 6 |

## Números verificados na última execução

- `npm run typecheck`: 0 erros
- `npm run lint`: 0 warnings
- `npm run test`: 171/171 testes em 33 arquivos
- `npm run build` (Vite 5.4.21):
  - JS produção: 856.74 kB
  - Gzip: 236.21 kB
  - Módulos: 149
  - Tempo de build: ~4 s

Globalmente, a linha vai de **844.74 kB / 232.84 kB gzip (145 módulos)** para **856.74 kB / 236.21 kB (149 módulos)** — aumento pequeno e associado à camada de perfil/strapping de dispositivo e aos módulos de gravação segura. O ganho real de recursos está na redução do custo de execução (GPU e CPU) via perfis, término do renderidle inútil e cache de análise de áudio.

## Regra de ouro

- Nenhuma fase é finalizada sem `tsc --noEmit` zero, `eslint` zero warnings, `vitest` passando e `vite build` verde.
- Quando um número de bundle muda, o relatório atualizado reflete o delta real, nunca um salto apontado.
- A Fase 5 é obrigatória para continuar com perfil automático/UI; sem ela não há estado de dispositivo coeso.
