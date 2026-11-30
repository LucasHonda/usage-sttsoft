# STT AI Usage

Instrumento pessoal Codex + Claude Code para Motorola One Vision, com Ambient Mode, PWA, atualização SSE e ingestão de metadados reais.

Uso principal horizontal: mostradores à esquerda, total/histórico no centro e limites à direita. A interface se ajusta à altura visível do navegador, incluindo suas barras. A PWA prefere landscape; no navegador também há layout vertical responsivo.

Produção: https://usage.sttsoft.com.br — login por senha própria do painel.

## Arquitetura

```text
HONDA-PC
  sessões JSONL → coletor incremental → SQLite local / fila
                                  ↓ HTTPS + chave revogável
Cloudflare Tunnel → NAS 127.0.0.1:3201 → Fastify
                                        ├─ SQLite persistente
                                        ├─ API autenticada / SSE
                                        └─ React / Vite / Tailwind / Recharts / SVG
```

O container único serve frontend e API na mesma origem. `apps/dashboard`, `apps/api` e `apps/collector` compartilham `packages/contracts`; os parsers ficam em `packages/providers`. Simplifica o deploy sem remover a separação dos componentes.

Entrada inclui cache; saída inclui raciocínio quando disponível. Cache e raciocínio não são somados novamente ao total. Limites oficiais, metas pessoais e custo equivalente são conceitos separados. Percentuais ausentes aparecem como indisponíveis; metas são opt-in.

## GitHub Actions

`Build e testes` executa testes e build com Node 22/24 no Linux e Node 24 no Windows, testes de navegador Chromium e build da imagem Docker. O build compilado fica disponível no artefato `stt-ai-usage-build` por 14 dias.

`Gerar ZIP do coletor` gera `stt-ai-usage-claude-portatil-windows.zip` em um Windows limpo, sem configurações, chaves ou histórico local. Para baixar: abra **Actions → Gerar ZIP do coletor → execução concluída → Artifacts → stt-ai-usage-claude-portatil-windows**. O download do GitHub contém o ZIP do coletor. Os artefatos ficam disponíveis por 30 dias e exigem login no GitHub.

`Gerar ZIP do coletor` chama `Build e testes` em pushes e pull requests; o ZIP só é gerado depois que todos os testes e builds passarem. `Build e testes` também pode ser executada manualmente, sem publicar versão. Não há deploy automático no NAS.

Cada push no `main` aprovado publica automaticamente a próxima versão **patch** em **Releases** (`v1.1.1 → v1.1.2 → v1.1.3`). Para uma atualização **minor** (`v1.1.3 → v1.2.0`), abra **Actions → Gerar ZIP do coletor → Run workflow**, selecione a branch `main` e escolha `bump: minor`. A opção manual `patch` publica a próxima correção. Falhas de build ou testes não publicam versão.

O anexo permanente é `stt-ai-usage-claude-portatil-windows-vX.Y.Z.zip`. A publicação é serializada; reexecutar a mesma execução reutiliza a versão publicada por ela. Também é possível enviar uma tag explícita `vMAJOR.MINOR.PATCH`; branches diferentes de `main` e pull requests geram somente artefatos temporários.

## Ambiente local

Node.js **22.19+** na linha 22 LTS (usa `node:sqlite`). PowerShell 7 no Windows.

```powershell
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

O servidor de testes é isolado, com banco em memória e dados sintéticos identificados por `fixture-test`; não é publicado. `npm run dev` exige `DASHBOARD_PASSWORD_HASH`, usa porta 3201 e serve o build em `dist/dashboard`. Para HTTP local, definir `COOKIE_SECURE=false` e `APP_ORIGIN=http://localhost:3201`.

## Deploy em um NAS novo

1. Copiar somente fontes e lockfile, sem `.env`, `node_modules`, logs ou bancos.
2. Executar `npm ci` e `npx tsx infrastructure/provision.ts` uma única vez no servidor, em diretório privado. Isso gera `.env`, banco e `data/initial-access.json`. O arquivo contém a senha inicial do painel e chave do agente: guardar em local protegido e removê-lo após a configuração.
3. Garantir que `data/` é gravável pelo UID 1000 do container. Preservar seu conteúdo entre releases.
4. Executar `docker compose up -d --build`; aguardar estado `healthy`.
5. Verificar `/health` com 200 e `/v1/usage/summary` com 401 sem sessão.
6. No Tunnel existente, adicionar a regra abaixo **antes** do fallback; fazer backup e validar a configuração antes de reiniciar o serviço.

```yaml
- hostname: usage.sttsoft.com.br
  service: http://127.0.0.1:3201
```

Criar DNS com `cloudflared tunnel route dns <tunnel-id> usage.sttsoft.com.br`. Manter os certificados do Tunnel no NAS. Não é necessário Cloudflare Access: o produto implementa autenticação própria; chaves de agentes não autorizam leitura do painel.

O Compose usa a rede Docker `bridge` já existente e publica somente em loopback. Foi necessário no NAS atual porque seus blocos para novas redes estavam esgotados. Não criar mapeamento externo para 3201.

## Coletor Windows

Para notebook corporativo sem administrador, há um modo portátil separado que coleta **somente Claude Code** e roda manualmente com o Node já instalado. Preparar no computador de desenvolvimento com `node infrastructure/package-portable.mjs` (Python é usado somente para criar o ZIP). A saída é `data/stt-ai-usage-claude-portatil-windows.zip`, contendo apenas seis arquivos permitidos, sem chave ou histórico. Não executar o pacote dentro da pasta de staging.

No notebook, extrair numa pasta gravável do usuário, gerar uma chave do coletor no painel e executar `node iniciar.mjs`; a chave é solicitada com entrada oculta. Não exige npm install, serviço, tarefa, PowerShell, alteração de política ou modificação do Node. O terminal permanece aberto e Ctrl+C cancela a rede e encerra a execução. `node iniciar.mjs --check` verifica a compatibilidade e presença da fonte sem criar configuração nem enviar dados. Instruções completas no `LEIA-ME.txt` do pacote. O acesso ao domínio e execução de scripts continuam sujeitos às permissões existentes da empresa.

Depois de `npm ci` e `npm run build`, executar no PowerShell 7:

```powershell
./infrastructure/windows/install.ps1 -ServerUrl https://usage.sttsoft.com.br -Name HONDA-PC
```

Informar uma chave criada em Configurações → Coletores. A instalação usa `%LOCALAPPDATA%\STT AI Usage`, restringe as permissões ao usuário e SYSTEM, mantém SQLite local e registra a tarefa `STT AI Usage Collector` no login do usuário. A tarefa roda oculta por um inicializador WScript do Windows, que aguarda o Node e o isola do console; também inicia imediatamente. Reinstalação deve reutilizar a chave existente ou revogar a antiga; IDs de eventos continuam únicos mesmo com outra chave.

```powershell
Get-ScheduledTask -TaskName 'STT AI Usage Collector'
Get-Content "$env:LOCALAPPDATA\STT AI Usage\collector.log" -Tail 5
./infrastructure/windows/configure.ps1 -ReplaceKey
./infrastructure/windows/uninstall.ps1
```

`configure.ps1` altera a configuração; reiniciar a tarefa para aplicar. Desinstalar remove a tarefa e preserva dados/configuração. Revogar a chave no painel interrompe sua autorização no servidor. Nunca compartilhar `collector.json`.

Descoberta padrão: `CODEX_HOME` ou `~/.codex/{sessions,archived_sessions}` e `CLAUDE_CONFIG_DIR` ou `~/.claude/projects`. Caminhos personalizados: `codexHome` e `claudeHome` no JSON local. A fila retém metadados durante indisponibilidade; cursores e eventos são gravados em transação. Linhas acima de 8 MiB são descartadas com erro informado no heartbeat, sem bloquear os registros seguintes; linhas parciais menores aguardam newline. Não lê arquivos de credenciais nem consulta endpoints privados.

O pacote portátil v1.1 também permite ativar os limites oficiais do Claude Pro/Max pela status line: `node ativar-limites.mjs`. A ativação solicita confirmação, faz backup de settings.json e recusa substituir uma status line existente. Depois de reabrir o Claude Code e receber uma resposta, o coletor envia apenas os percentuais e horários fornecidos. Em rede corporativa, iniciar com `node --use-system-ca iniciar.mjs`. Para remover a integração antes de apagar a pasta: `node ativar-limites.mjs --desativar`.

## Instalar no Motorola

Abrir a URL no Chrome, entrar no painel e escolher menu ⋮ → **Instalar app** ou **Adicionar à tela inicial**. Abrir pelo ícone. Ambient Mode vem ativo; a engrenagem discreta abre configurações. Tela e renovação de Wake Lock dependem do suporte do navegador; sem suporte, ajustar manualmente o tempo de suspensão do Android.

Dados offline ficam marcados **DADOS DESATUALIZADOS** com hora de sincronização. O cache privado expira junto com a autorização local da sessão e é removido no logout. Sem sessão válida e sem conexão, será necessário reconectar para entrar. Descanso altera o brilho visual, não a configuração de brilho físico do aparelho.

Build alvo Chrome 79, com detecção de Wake Lock e suporte progressivo. A versão efetivamente instalada e a instalação física no Motorola ainda precisam ser verificadas no aparelho.

## Operação e recuperação

NAS atual: `/data/apps/stt-ai-usage/releases/20261130-phone-layout`; banco compartilhado em `/data/apps/stt-ai-usage/data/usage.sqlite`; `.env` fica na release com modo 600. O coletor continua ligado a HTTPS durante troca de release; interrupções entram na fila local.

```sh
cd /data/apps/stt-ai-usage/releases/20261130-phone-layout
docker compose ps
docker compose logs --tail 30 app
docker compose restart app
```

Antes de uma atualização, salvar a imagem anterior (`docker image tag stt-ai-usage-app:latest stt-ai-usage-app:previous`) e fazer backup consistente do SQLite. Usar a API SQLite de backup ou parar o container antes de copiar **todos** os arquivos do diretório de dados. Não copiar só o `.sqlite` com WAL em uso. Reverter restaurando a imagem anterior e recriando o container com o mesmo volume; restaurar banco apenas de backup consistente e compatível.

Retenção configurável de 7 a 3650 dias; padrão 365. IDs mínimos de deduplicação sobrevivem à remoção de métricas para impedir reimportação. Chaves e sessões são armazenadas como hashes no servidor; timestamps UTC, dias e exibição em America/Sao_Paulo. Não há cobrança/API privada embutida.

Detalhes: [fontes e limitações](docs/sources.md), [relatório de entrega](docs/delivery.md), [requisitos](docs/requirements.md).
