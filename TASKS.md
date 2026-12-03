# TASKS — Linha de performance

## Quarta rodada — export offline MP4 (concluída em 2026-12-03)
- [x] Diagnosticar o `.webm` enviado: sem `duration`, `avg_frame_rate=0/0`, VP9/Opus
- [x] Implementar export WebCodecs H.264/AAC com muxer MP4 faststart
- [x] Renderizar frames por timestamp fixo, sem tempo real nem rAF
- [x] Gerar análise de áudio offline (FFT) no contrato do preview
- [x] Gravar duração, taxa de frames e metadados de título/artista/álbum
- [x] Mostrar revisão do título e do nome do arquivo antes de exportar
- [x] Aplicar configuração direto na engine no batch (funciona com aba oculta)
- [x] Reduzir MSAA do perfil de export e ativar preset rápido do encoder
- [x] Validar MP4 16:9, 9:16 e lote de 3 jobs com ffprobe

## Terceira rodada — espectro/flicker/atmosfera (concluída em 2026-11-29)
- [x] Analisar o vídeo de teste quadro a quadro com ffmpeg
- [x] Trocar o FFTBars do T5 pelo FlatSpectrum estável
- [x] Corrigir barras zeradas em faixas logarítmicas sub-bin
- [x] Mostrar apenas play ou pause, nunca os dois
- [x] Separar trilha/preenchimento/thumb do progresso e corrigir largura
- [x] Impedir progresso cheio sem áudio/faixa válida
- [x] Suavizar glitch, chroma e scanlines do acabamento
- [x] Adicionar poeira e arcos orbitais reativos ao T5
- [x] Validar exportação real 1920×1080 com áudio estéreo

## Segunda rodada de QA e personalização (concluída em 2026-11-29)
- [x] Reproduzir T5 e player com áudio/capa reais de `src/tests`
- [x] Corrigir barras sobre metadados e ícone de transporte do T5
- [x] Corrigir ordem de render do título do player e trilha invisível
- [x] Adicionar botão play/pause e controles de capa/tempo/tamanho ao player
- [x] Criar defaults sem sobreposição por tipo e proporção
- [x] Corrigir raio/borda de formas não quadradas
- [x] Adicionar amplitude/suavização ao waveform e remover seno no silêncio
- [x] Semear geometria nativa na primeira troca de formato
- [x] Criar template BASE LIVRE sem conteúdo assado
- [x] Rodar typecheck, lint, 197 testes, build e exportação real

## QA de personalização e três formatos (concluída em 2026-11-26)
- [x] Auditar elementos, formatos, áudio, persistência e exportação
- [x] Corrigir grupos de elementos não anexados à cena
- [x] Implementar composição independente por formato (16:9 / 9:16 / 1:1)
- [x] Completar inspetor universal e controles por tipo
- [x] Redesenhar espectro como 2D plano e reativo
- [x] Adicionar testes de três formatos, histórico, espectro e resize
- [x] Validar exportação real nos três formatos
- [x] Registrar limitações em `docs/qa/QA_REPORT.md`

## Fase 0 — Baseline (concluída)
- [x] Medir lint, typecheck, teste e build
- [x] Gerar documentos de gargalos
- [x] Comitar commit `a594f25`

## Fase 1 — Composição e alocações (concluída)
- [x] Executar `353618f` com checks verdes
- [x] Atualizar `PROGRESS.md`

## Fase 2 — WebGL e GPU (concluída)
- [x] Executar `0a14d97` com checks verdes
- [x] Atualizar `PROGRESS.md`

## Fase 3 — Áudio e processamento de asset (concluída)
- [x] Executar `6c3c401` com checks verdes
- [x] Atualizar `PROGRESS.md`

## Fase 4 — Gravação mais segura (concluída)
- [x] Executar `881bf57` com checks verdes
- [x] Atualizar `PROGRESS.md`

## Fase 5 — Perfis de dispositivo (em andamento)
- [x] Criar `device-performance.ts` com `DevicePerformanceManager`
- [x] Criar UI `DevicePerformancePanel.tsx`
- [x] Integrar ao `VisualEngine`
- [x] Atualizar `PROGRESS.md` e `TASKS.md`

## Fase 6 — Startup e bundle (não iniciada)
- [ ] Criar e aplicar novos perfis de startup
- [ ] Código-splitting/importação dinâmica
- [ ] Verificar bundle segunda vez
- [ ] Atualizar relatório

## Fase 7 — Stress e regressão (não iniciada)
- [ ] Testes de carga e de regressão
- [ ] Relatório final
- [ ] Resumo de resultados por fase
