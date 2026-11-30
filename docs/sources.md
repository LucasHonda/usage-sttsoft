# Fontes investigadas — 29/11/2026

## Evidência local

- Codex CLI `0.171.0-alpha.13.2`, Claude Code `2.1.114`, Node `22.19.0` no HONDA-PC.
- Apenas diretórios de sessões JSONL foram examinados. Nenhum arquivo de autenticação foi lido.
- Codex: `session_meta`, `turn_context`, `token_usage_record` e `event_msg/token_count`; campos de contagem, modelo, identificadores opacos e snapshots `rate_limits`.
- Claude: mensagens `assistant` com `message.id`, `requestId`, `message.model`, `message.usage`, `timestamp`; cache creation/read e output details/thinking quando presente.
- Conteúdo de mensagens não integra o contrato, fila ou transmissão. O parser JSON precisa ler o registro local, mas extrai exclusivamente campos permitidos. IDs são SHA-256 e caminhos ficam apenas no checkpoint local.

## Documentação e projetos

- [Protocolo oficial Codex](https://github.com/openai/codex/blob/main/codex-rs/protocol/src/protocol.rs): `TokenUsageRecord`, `TokenUsageInfo`, `RateLimitSnapshot` e `RateLimitWindow`; percentuais e resets vêm do snapshot, não de cálculo por tokens.
- [Issue oficial sobre repetição de last_token_usage](https://github.com/openai/codex/issues/14489): fundamenta não somar repetidamente o último consumo em atualizações só de limite.
- [Monitoramento oficial Claude Code](https://code.claude.com/docs/en/monitoring-usage): OpenTelemetry é alternativa suportada para futura coleta, sem necessidade de exportar prompts. O MVP usa o histórico JSONL efetivamente encontrado para importação retroativa.
- [Custos e uso Claude Code](https://code.claude.com/docs/en/costs): métricas de sessão e estimativas de API são distintas dos limites da assinatura. `/usage` é interativo e não foi automatizado como API privada.
- [ccusage](https://github.com/ryoppippi/ccusage), [licença MIT](https://github.com/ryoppippi/ccusage/blob/main/LICENSE), [parser Codex](https://github.com/ryoppippi/ccusage/blob/main/rust/adapters/codex/src/parser/usage.rs), [filtro de replay](https://github.com/ryoppippi/ccusage/blob/main/rust/adapters/codex/src/parser/replay_filter.rs): a árvore atual usa Rust. Não foi reaproveitado código; implementar um parser TypeScript pequeno evitou acoplar outra CLI/runtime e permitiu fila incremental e contratos de privacidade próprios. O estudo confirmou necessidade de deltas, deduplicação e tratamento de replay.
- [Fastify Reply](https://fastify.dev/docs/latest/Reference/Reply/) e documentação oficial Vite/Recharts consultadas via Context7 para streaming e build.

## Semântica

Codex prefere os registros por resposta, deduplicados por `response_id`, quando o arquivo usa esse formato. Snapshots cumulativos ficam apenas como fallback de arquivos antigos; repetição sem crescimento não cria consumo. Contadores regressivos não geram deltas negativos. Logs copiados/forks com as mesmas respostas não duplicam os registros. Modelos são obtidos do contexto local, com `unknown` quando ausente.

Claude usa `message.id` + `requestId`; múltiplos snapshots de uma mensagem são reconciliados pelo maior total observado, preservando uma observação completa. A fila faz a mesma reconciliação antes de enviar. Isso evita somar cada bloco da resposta como uma chamada nova e evita construir cache maior que a entrada.

Codex: `input` já contém cached input e cache write; `output` já contém reasoning. Claude: `input = input_tokens + cache_read_input_tokens + cache_creation_input_tokens`; `total = input + output`. `reasoning` pode ser null e nunca é adicionado novamente. Os totais representam tokens processados, incluindo cache; não são equivalentes a cobrança, créditos ou percentual da assinatura.

Limites Codex são extraídos de `primary/secondary`, `used_percent`, `window_minutes`, `resets_at`. Snapshot tem origem e horário. No anel só é usado se tiver menos de 30 minutos e não tiver passado o reset; caso contrário aparece antigo na seção de limites e o anel usa meta pessoal ou estado neutro. Um snapshot não é consulta contínua ao provedor.

## Disponibilidade

| Métrica | Codex | Claude Code |
|---|---|---|
| Entrada/saída/total/modelo | Sim, logs locais | Sim, logs locais |
| Cache read/write | Quando informados | Quando informados |
| Raciocínio | Quando informado, subconjunto da saída | `thinking_tokens` quando informado; ausente é null |
| Janela/percentual/reset | Snapshots reais dos logs | Status line oficial, quando configurada e informada pelo Claude |
| Limite semanal | Snapshot `window_minutes >= 10000` | `rate_limits.seven_day` da status line oficial |
| Custo equivalente API | Indisponível para modelos sem preço verificado | Indisponível para modelos sem preço verificado |
| Execução em andamento | Não inferida | Não inferida |

Não foi utilizado endpoint privado, token OAuth, `auth.json` ou `.credentials.json`. A presença de uma CLI não garante histórico completo: somente arquivos existentes na máquina entram na cobertura. Retenção do provedor, limpeza de logs, outras máquinas ou uso web podem produzir diferenças em relação à conta.

O histórico Claude encontrado termina em `2026-11-02T01:05:14Z` (1º de novembro em São Paulo); consumo zero hoje reflete esses registros e não uma falha de autenticação. Codex continuou produzindo eventos e snapshots reais durante a validação.

Atualização 30/11/2026: [status line oficial](https://code.claude.com/docs/en/statusline#rate-limit-usage) fornece `five_hour` e `seven_day` para assinaturas elegíveis após a primeira resposta. Implementada no portátil v1.1 com origem `claude-statusline`, sem acesso a tokens de autenticação. O entendimento anterior de indisponibilidade estava restrito ao parser JSONL e não cobria essa interface oficial.
