# TASKS — Linha de performance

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
