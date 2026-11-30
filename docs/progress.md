# Execução — plano 2026-11-29-stt-ai-usage

Plano: ../../docs/superpowers/plans/2026-11-29-stt-ai-usage.md no diretório NAS pessoal.

- Desenho aprovado pelo usuário; publicação e instalação autorizadas no pedido.
- Decisão: execução direta nesta sessão, preservando autorização sem nova confirmação de plano. Projeto novo em repositório próprio, branch codex/stt-ai-usage, para não misturar serviços existentes.
- OpenViking Experience/Rules: ferramentas não registradas, consulta indisponível; sem substituição por acesso direto.
- Task 1: parsers implementados, quatro testes passaram após falha inicial por módulo ausente. Codex 0.171.0-alpha.13.2, Claude Code 2.1.114, Node 22.19.0.
- Task 2: API implementada; quatro testes passaram incluindo autenticação, CSRF, persistência, deduplicação, fuso e retenção.
- Task 3: coletor implementado; dois testes passaram incluindo rotação, truncamento, arquivo parcial, reinício e confirmação perdida.
- Task 4: build/typecheck e sete testes Playwright passaram, incluindo 360x840 sem rolagem e recuperação offline. Corrigidos POST sem body JSON e excesso de altura observados nos testes.
- Task 5: em andamento. NAS server-i5, Docker Compose 2.40.3, porta 3201 livre no inventário. Tunnel local /etc/cloudflared/config.yml, serviço ativo. Requer sudo com autenticação para alterar configuração. Certificado Cloudflare já presente no NAS, sem leitura de seu conteúdo.
- Ruling: preços não verificados para os modelos locais; custo equivalente indisponível, sem números inventados.
- Ruling: formatos atuais ccusage migrados para Rust; parser TypeScript próprio, sem copiar implementação nem adicionar CLI pesada.
- Task 5: implementada e validada: container saudável no NAS, rota HTTPS, chave própria revogável, coletor Windows Running com gatilho no login, dados reais de ambos os provedores e fila zerada. Evidências em delivery.md e public-validation.json.
- Revisão independente: quatro achados corrigidos com testes RED→GREEN: máximo Claude na fila, linhas >8MiB, reconciliação consistente de cache e validade offline ligada à sessão.
- Ruling: linhas >8MiB são descartadas com erro no heartbeat para manter leitura limitada; custo é possível lacuna de métricas dessas linhas. Nenhum descarte na importação real.
- Ruling: rede Docker bridge existente, pois pools de novas redes estavam esgotados; publicação permanece somente loopback. Nenhuma alteração de pools ou redes dos outros serviços.
- Ruling: repositório novo sem base/remoto; manter branch local codex/stt-ai-usage, sem merge/push não solicitado.
- Testes adicionais: SSE real/expiração, reimportação do histórico e troca de chave não duplicam totais, persistência após restart, rede lenta e offline, todas as quatro posições de deslocamento 21:9. Corrigido overflow de 1px causado por transladar o elemento que ocupa toda a largura; agora somente seu conteúdo se desloca dentro das margens.
- Pendência humana: validar navegador, instalação PWA e Wake Lock no Motorola físico. Limites Claude e preços sem fonte verificada permanecem indisponíveis, conforme requisitos.
- Verificação operacional final encontrou tarefa interrompida com código Windows 0xC000013A (CTRL_C). Inicializador da tarefa alterado para WScript GUI oculto, aguardando o processo Node, para isolar o console e manter acompanhamento/reinício pelo Agendador. Preservados o gatilho no login e a fila durável.
- Verificação após ajuste do inicializador: 11/11 Playwright passaram; tarefa continuou Running após encerramento da suíte; API pública confirmou heartbeat de 8 segundos e fila 0. Typecheck, build e 15/15 testes Node passaram. Repo próprio preservado, sem push.
