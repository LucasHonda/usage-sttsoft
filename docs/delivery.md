# Entrega — STT AI Usage MVP 1

Validado em 29/11/2026, horário de São Paulo. URL: https://usage.sttsoft.com.br.

## Implementação

Monorepo solicitado, com frontend React/Vite/TypeScript/Tailwind, gráficos Recharts/SVG, backend Fastify/SQLite e coletor Node/TypeScript. Um container serve API e frontend, com banco em volume fora da release. SSE envia invalidações e mantém reconexão; snapshots são recarregados após interrupção. Fallback de consulta respeita a configuração de atualização.

Ambient Mode padrão, dois instrumentos, metas pessoais, hoje/24h/7d/30d, entrada/saída/cache, comparação quando há cobertura, limites com countdown local, atividade recente, hora/data e sincronização. A configuração secundária controla descanso, deslocamento discreto, retenção e agentes. Manifest, ícones, service worker, cache estático e página offline estão presentes.

Senha própria do painel, cookie HttpOnly/Secure/SameSite Strict, origem validada para escrita, rate limiting, schemas estritos, headers de proteção, chaves revogáveis de agentes e identificadores únicos globais de eventos. Cache offline acompanha expiração da autorização e é eliminado no logout. Telemetria não aceita campos extras de conversa.

## Evidências reais

- Container `stt-ai-usage-app-1` saudável; somente `127.0.0.1:3201` publicado, rede bridge existente. Nenhum container existente foi removido.
- Rota adicionada ao Tunnel após validação. Backup: `/etc/cloudflared/config.yml.backup-usage-20261130T003504Z`. DNS CNAME criado pelo cloudflared e HTTPS validado.
- Tarefa Windows `STT AI Usage Collector` registrada no login do usuário e observada em estado Running. Instalação em `%LOCALAPPDATA%\STT AI Usage`, com configuração restrita ao usuário e SYSTEM.
- Primeira importação real: 10 arquivos Codex e 7 arquivos Claude, sem erros de parsing reportados; fila esvaziada.
- Banco observado com 650 eventos Claude únicos / 120.378.056 tokens e 396 eventos Codex únicos / 57.722.512 tokens. Codex continuou crescendo durante os testes. Totais incluem cache conforme semântica documentada; não são valores monetários.
- Reimportação completa independente enviou novamente o histórico: Claude permaneceu em 650 eventos / 120.378.056 tokens; nenhum ID duplicado no banco. Codex acrescentou somente novas respostas da atividade real.
- Reinício do container preservou os 1.044 registros existentes; na leitura posterior havia 1.045 devido a um novo evento Codex. Claude permaneceu com os mesmos totais; zero IDs duplicados.
- Validação HTTPS: health 200, resumo sem sessão 401, login 200, resumo autenticado 200, logout 200, sessão revogada 401. Evidência sanitizada em `public-validation.json`.
- Browser Chromium real acessou a produção autenticada: viewport e documento 360 × 840, sem rolagem/overflow, service worker controlador presente, conexão e coletor online, zero erros JavaScript. Capturas: `dashboard-real-360.png` e `dashboard-real-desktop.png`.
- Captura mobile mostrou Codex 24% da janela real de 5 horas e 4% semanal, com resets e horário de snapshot; Claude ficou neutro com percentual indisponível e zero tokens hoje. Esses valores são evidência de um instante, não garantia de estado atual.

## Testes

- 15 testes Node/TypeScript: parsers, cumulativos, snapshots repetidos, campos ausentes, cache/raciocínio, privacidade, timezone, idempotência após restart, retenção, troca de agente, autenticação, CSRF, chaves revogadas, SSE real, expiração de SSE, fila offline/ack perdido, rotação/truncamento/linhas parciais e linha acima de 8 MiB.
- 11 Playwright: 360×840, 390×844, 768×1024, 1440×1000, quatro posições de deslocamento ambiente sem overflow, metas/configurações/períodos, indisponibilidade explícita, offline e recuperação, logout/cache, expiração offline, requisição lenta/falha temporária e atualização por SSE real.
- Typecheck e build de produção; build Docker executado no NAS.
- Revisão independente encontrou quatro falhas; todas foram reproduzidas por testes falhando e corrigidas, com suíte passando depois.
- Verificação operacional final: o coletor havia sido interrompido pelo Windows com 0xC000013A. A tarefa passou a usar inicializador WScript GUI oculto. Após executar novamente os 11 testes de interface e encerrar seus processos, a tarefa permaneceu Running; o servidor confirmou heartbeat com 8 segundos de idade e fila zero.

## Limitações e intervenção humana

1. Falta testar **o Motorola físico**, identificar a versão de seu navegador, instalar a PWA e observar Wake Lock, retomada e legibilidade real à distância. Emulação 21:9 não substitui essa etapa.
2. Claude não expõe percentuais de assinatura por uma fonte local suportada nesta integração. Usar meta pessoal se desejado; não há número inventado ou endpoint privado.
3. Custo equivalente indisponível para modelos sem preço verificado. Nenhuma estimativa arbitrária foi apresentada.
4. Histórico é o que existe localmente, não uma auditoria integral da conta. Claude não tem eventos atuais nos registros encontrados.
5. Linhas acima de 8 MiB são descartadas e contadas como erro para manter memória limitada e permitir continuar o arquivo. Se uma dessas linhas contiver uso relevante, haverá uma lacuna; nenhuma foi reportada na importação real.
6. Wake Lock não garante execução da PWA em segundo plano ou controle do brilho físico. Descanso é visual e exige ajuste de suspensão no aparelho caso o navegador não suporte a API.

Não declarar aceite físico da PWA concluído. Os demais fluxos foram verificados com serviços e registros reais, sem mocks em produção. Instruções de deploy, instalação, backup e reversão no README.

## Atualização horizontal — 29/11/2026

Após foto do Motorola e confirmação do usuário, uso horizontal passa a ser prioritário. Em telas paisagem com largura a partir de 640px e altura até 600px, o painel distribui instrumentos à esquerda, total/histórico ao centro e limites à direita, mantendo cabeçalho e atividade nas bordas superior/inferior. A altura acompanha o viewport visível do navegador, com fallback para navegadores sem Visual Viewport API. O manifest passa a preferir landscape; o layout vertical continua disponível no navegador.

Os quatro testes novos reproduziram o corte anterior e passaram com o ajuste, incluindo 840×360, 840×280, 760×300 e 720×280. Cobrem limites presentes, total longo, seções inteiras sem rolagem e abertura das configurações. Suíte completa de interface: 15/15 passando, além de typecheck/build. Revisão independente não encontrou problema importante. Validação física da nova versão depende de atualizar a página no aparelho.

## Indicadores de coletores — 30/11/2026

O notebook corporativo conectou usando Node 24 com `--use-system-ca`, mantendo a validação TLS pelos certificados confiáveis do Windows. Recebido heartbeat real do NOTEBOOK-CLAUDE, 34 arquivos detectados e fila zero. O painel anterior considerava apenas o primeiro agente na lista e não identificava esse notebook.

Corrigido para considerar todos os agentes não revogados, com estado por provedor abaixo de cada mostrador, contagem dos online e nomes/estados no rodapé. Nas configurações: Online, Sem sinal, Aguardando conexão e Revogado. Sem heartbeat durante 90 segundos o estado fica sem sinal; chave ainda não utilizada fica aguardando. Esse estado indica o coletor, não uma geração Claude/Codex em execução.

20 testes de lógica/integração e 17 Playwright passaram, incluindo notebook online com primeiro PC offline e regressões dos layouts horizontal/vertical. Typecheck, build e revisão independente passaram. Release: `/data/apps/stt-ai-usage/releases/20261130-collector-status`.

## Limites oficiais Claude Pro — 30/11/2026

Identificada fonte oficial adicional que a implementação inicial não utilizava: `rate_limits.five_hour` e `rate_limits.seven_day` no JSON stdin da status line do Claude Code. Não requer conectar a conta ao painel nem ler credenciais OAuth. Fonte: https://code.claude.com/docs/en/statusline#rate-limit-usage.

Portátil v1.1 inclui `statusline.mjs` e ativador manual `ativar-limites.mjs`. O ativador pede SIM, cria backup do settings.json do usuário, preserva as demais preferências e recusa substituir status line existente. Desativar remove somente o comando desta integração. Nenhum serviço, tarefa ou política de execução é alterado.

O produtor filtra exclusivamente janelas, percentuais e resets, grava um sidecar atômico e não faz rede. O coletor lê esse sidecar e usa a fila autenticada já existente; origem `claude-statusline`. Backend aceita a nova origem e o frontend já usa os snapshots para anel, janela de 5h, semana e countdown. O texto de ausência passa a indicar que aguarda snapshot, sem afirmar que não existe fonte suportada.

Validação: 25 testes Node e 18 Playwright, typecheck/build; pacote ZIP de seis arquivos com allowlist e sem chave/histórico. Execução isolada do bundle testada com payload sintético, verificando filtro de privacidade, ativação/backup e desativação que preserva as outras preferências. Nenhum snapshot sintético foi enviado à produção. Revisão independente sem bloqueadores; instrução de remoção foi corrigida para desativar antes de apagar a pasta.

Pendente humana: atualizar o pacote no notebook, executar o ativador, reabrir Claude Code e produzir uma resposta para obter os primeiros percentuais reais. Não considerar coleta real de limites do Pro validada antes disso. Release: `/data/apps/stt-ai-usage/releases/20261130-claude-limits`.

## Correção do layout após foto do aparelho — 30/11/2026

Usuário confirmou funcionamento dos limites Pro e enviou foto com textos sobrepostos. Causa reproduzida: as quatro janelas preenchidas ultrapassavam o rodapé em mais de 20px; mostradores centralizados podiam sair da área disponível. As linhas fracionárias abaixo de 1fr também deixavam espaço livre enquanto o gráfico era comprimido.

Os mostradores agora têm linhas reservadas para título, anel, tokens, janela e coletor; SVG se ajusta ao espaço restante. Total diário tem grade interna e o histórico usa a altura efetivamente disponível. Em paisagem, cada janela apresenta renovação e percentual na mesma linha, e a atualização aparece uma vez por provedor; em retrato os detalhes por janela são preservados. Rodapé horizontal reduzido de 28 para 14px e uma única linha, conforme pedido; detalhes dos computadores ficam nas configurações. O eixo do gráfico ocupa 18px e o título redundante do histórico sai apenas em telas horizontais muito baixas.

25 testes Node, build/typecheck e 22 Playwright passaram. Quatro testes novos usam emulação mobile DPR3 com ambos os provedores e quatro janelas: 840×280, 760×280, 720×260 e 840×360. Medem títulos, números, limites e rodapé, verificam barras visíveis e ausência de overflow; os testes anteriores só mediam parte dos blocos. A carga de precache de 22 navegadores frios atingiu o limite HTTP da fixture: limite ampliado apenas no servidor de testes, mantendo produção em 600/min. Revisão independente sem regressão importante.

Release: `/data/apps/stt-ai-usage/releases/20261130-phone-layout`. A inspeção no aparelho físico requer recarregar a página depois da publicação.

## Preservação dos percentuais sem atividade — 30/11/2026

O mostrador descartava visualmente o último percentual após 30 minutos ou ao alcançar `resetsAt`, embora o SQLite e a lista de limites preservassem o snapshot. O anel agora mantém a última leitura e identifica dados antigos como “ÚLTIMO REGISTRO”, com data/hora e sem inferir consumo zero após uma renovação. Uma nova leitura substitui a anterior, inclusive quando o percentual recebido é zero. Metas pessoais continuam sendo usadas somente quando não existe snapshot de limites.

Regressão reproduzida antes da alteração: esperado `38%`, recebido `—`. Build/typecheck e 23 testes Playwright passaram, incluindo envelhecimento de snapshot, reset vencido, recarga, cache offline e retomada com leitura zero.
