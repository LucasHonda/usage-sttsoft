# STT AI Usage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** coletar metadados reais no Windows e apresentar telemetria pessoal autenticada no NAS.
**Architecture:** coletor incremental com SQLite local e fila durável, contratos compartilhados, API Fastify/SQLite e dashboard React com SSE e PWA.
**Tech Stack:** TypeScript, React, Vite, Tailwind, Recharts, SVG, Fastify, SQLite, Docker Compose.
**Spec:** ../../stt-ai-usage-design.md (aprovado em 29/11/2026).

## Global Constraints
- Sem prompts, respostas, código ou credenciais dos provedores na telemetria.
- UTC na persistência; America/Sao_Paulo na apresentação e limites de dias.
- Métricas ausentes indisponíveis, metas e custos claramente identificados.
- Isolar o projeto em stt-ai-usage; preservar outros serviços e arquivos existentes.
- Deploy autorizado no NAS e hostname usage.sttsoft.com.br; testar antes de alterar o Tunnel.

## Review Focus
- Confirmação perdida: reenvio idempotente não aumenta consumo.
- Eventos copiados entre arquivos: identidade independente de caminho.
- Cache e raciocínio: não somar subconjuntos duas vezes.
- Expiração/desconexão: painel não apresenta snapshot antigo como atual.
- Retenção: reimportação não ressuscita registros removidos.

### Task 1: investigar e definir contratos/parsers
**Files:** packages/contracts/src/index.ts; packages/providers/src/index.ts; tests/providers.test.ts; docs/sources.md.
**Interfaces:** parseRecord(provider, record, state): Parsed; UsageEvent; LimitSnapshot; CollectorState.
- [x] Inspecionar apenas campos permitidos de registros locais, documentação oficial e ccusage.
- [x] Escrever e executar testes falhando para deltas, duplicados, cache, linhas inválidas e snapshots.
- [x] Implementar parsers com IDs determinísticos, acumuladores e estados serializáveis; executar testes passando.

### Task 2: backend autenticado e persistente
**Files:** apps/api/src/{server,store,main}.ts; tests/api.test.ts.
**Interfaces:** createServer(options), Store.ingest(agentId, events, limits), Store.snapshot(period).
- [x] Testes falhando: autenticação separada, rejeição de campos extras, idempotência, timezone, retenção, agregação e SSE.
- [x] Implementar schemas estritos, login/sessão, chave de agente revogável, snapshots, settings e SSE.
- [x] Verificar persistência após reabrir banco e isolamento de endpoints.

### Task 3: coletor Windows incremental
**Files:** apps/collector/src/{engine,main}.ts; infrastructure/windows/*.ps1; tests/collector.test.ts.
**Interfaces:** Collector.scan(), Collector.flush(), Collector.heartbeat().
- [x] Testes falhando: linha parcial, rotação, truncamento, retry e confirmação perdida.
- [x] Persistir cursor, estado de parser e fila em transação; enviar lotes limitados e heartbeat sem caminhos.
- [x] Implementar configuração, descoberta, importação, tarefa no login e desinstalação.

### Task 4: dashboard e PWA
**Files:** apps/dashboard/src/*; apps/dashboard/public/*; tests/dashboard.spec.ts.
**Interfaces:** snapshot API compartilhado, sessão HttpOnly, SSE invalidando snapshots, settings autenticadas.
- [x] Playwright: login, instrumentos, configurações, 21:9, offline e SSE.
- [x] Implementar modo ambiente padrão, histórico por período, limites com countdown, cache identificado, Wake Lock e descanso.
- [x] Validar visualmente e corrigir overflow em mobile e desktop.

### Task 5: deploy e evidências
**Files:** infrastructure/docker/*; docker-compose.yml; .env.example; README.md; docs/delivery.md.
- [x] Build, testes, typecheck, verificação de privacidade e revisão independente.
- [x] Provisionar credenciais novas fora do Git, publicar containers isolados, testar auth/health/SSE/dados reais/reinício.
- [x] Instalar coletor Windows, validar heartbeat e eventos reais dos dois provedores.
- [x] Integrar Tunnel, verificar HTTPS protegido e documentar limitações físicas do Motorola.
