# STT AI Usage — desenho proposto

Estado: aprovado pelo usuário e implementado. Requisitos: anexo STT AI Usage — MVP 1, recebido em 29/11/2026.

## Objetivo
Instrumento pessoal de consumo Codex e Claude Code no Motorola One Vision, em retrato, com Ambient Mode padrão. Dados reais; ausência de métricas explicitamente identificada. Sem conteúdo de conversas ou credenciais dos provedores.

## Abordagem
Adotar o monorepo e a stack solicitados: React/Vite/TypeScript/Tailwind/Recharts/SVG, Fastify, SQLite persistente e coletor Node/TypeScript no Windows. Backend e frontend no NAS, expostos em usage.sttsoft.com.br pelo Tunnel existente.

Coletores no NAS exigiriam compartilhar arquivos privados do Windows. Consultar APIs privadas contrariaria os requisitos. Portanto, o coletor local com envio exclusivo de metadados é a abordagem proposta.

## Componentes e contratos
- packages/contracts: schemas de validação e tipos dos eventos, limites, heartbeat, configurações e respostas agregadas.
- packages/providers: parsers puros separados por provedor, com fixtures sintéticas sem conteúdo real.
- apps/collector: descoberta de arquivos, importação inicial, cursores persistentes, leitura incremental, tratamento de linha parcial, truncamento e rotação, fila durável, backoff e heartbeat.
- apps/api: autenticação do painel, chaves revogáveis independentes dos agentes, ingestão idempotente, agregações, configurações, retenção e SSE.
- apps/dashboard: painel, configurações discretas, cache explicitamente desatualizado, manifest, service worker e offline.
- infrastructure: Dockerfiles, scripts Windows e configuração de deploy.

## Semântica dos dados
Investigar versões e formatos locais antes de definir os parsers. Consultar documentação oficial e ccusage; documentar compatibilidade e licenças antes de reaproveitar código. Ler apenas campos de metadados permitidos e nunca transmitir os registros brutos.

Normalizar entrada, saída, cache de leitura, cache de criação e raciocínio, preservando a semântica de cada provedor. Evitar somar cache/raciocínio novamente quando forem subconjuntos. Contadores cumulativos usam deltas com estado persistente. Eventos recebem identificadores determinísticos; a API impõe unicidade por agente e evento. Reconciliação entre importação e coleta contínua deve manter os mesmos totais.

Limites oficiais são snapshots independentes do consumo. Não derivar percentuais da assinatura por tokens. Metas pessoais ficam rotuladas. Estimativas de custo só usam preços verificados por modelo; desconhecimento aparece como indisponível. Timestamps UTC; dias e períodos calculados em America/Sao_Paulo.

## Tela principal
Cabeçalho compacto com relógio, conexão e sincronização. Dois instrumentos circulares lado a lado, Codex verde e Claude terracota, com tokens de hoje e janela identificada. Abaixo: total diário, decomposição, barras compactas por período, limites e atividade recente. Sem afirmar execução em andamento por existir um log.

Fundo #0C1017, superfícies #151B25, números tabulares e SVG legível. Priorizar 360 × 840 CSS pixels como viewport inicial 21:9, verificando também outros tamanhos; a resolução física não define o viewport real. Configurações acessíveis por ação discreta, ocultas no modo ambiente.

## Ambient Mode e PWA
Atualização SSE com reconexão e recuperação por snapshot; polling de contingência. Contadores de renovação locais. Wake Lock com detecção de suporte e nova solicitação ao retornar à página. Horário de descanso, luminosidade visual reduzida, movimentos discretos configuráveis e respeito a movimento reduzido. Cache estático separado de snapshots privados; logout remove os dados locais. Dados offline exibem horário e estado desatualizado.

## Segurança e operação
Autenticação própria do painel, sessão HttpOnly/Secure/SameSite e proteção de ações de escrita contra CSRF. Segredos gerados durante provisionamento, fora do Git; chaves dos agentes armazenadas como hash no servidor. Ingestão restrita por schema, tamanho e frequência. Banco em volume persistente, backup e health check. Não alterar outros serviços do NAS. Instalação do coletor por tarefa no login, executada em segundo plano; desinstalação remove a tarefa sem apagar histórico por padrão.

## Validação e entrega
Testar parsers, duplicidade, cumulativos, linhas incompletas, rotação, fila/reconexão, autenticação, agregação, fuso, indisponibilidade e SSE. Playwright em mobile 21:9 e tamanhos adicionais, desconexão e rede lenta. Validar build Docker, dados reais dos dois provedores quando houver registros, reinício e persistência, isolamento de credenciais e acesso público protegido.

Relatório final com evidências, fontes e limitações, comandos de operação, backup, reversão e instalação PWA. A instalação física e a compatibilidade com o navegador efetivamente presente no Motorola dependem de acesso ao aparelho; não declarar essa etapa validada apenas por emulação.

## Decisões de implementação
Escolher porta livre após inventário do NAS, sem substituir containers existentes. Manter custo equivalente indisponível para modelos sem preço verificável. A disponibilidade de limites Claude e dos campos Codex permanece pendente da investigação. Não solicitar ou ler credenciais dos provedores.
