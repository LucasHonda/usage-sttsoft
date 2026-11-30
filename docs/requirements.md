# STT AI Usage — MVP 1

Você atuará como engenheiro de software full stack sênior, arquiteto de sistemas e especialista em UX/UI.

Desenvolva um novo serviço pessoal chamado **STT AI Usage**, que será disponibilizado em:

`https://usage.sttsoft.com.br`

## 1. Objetivo

Construir um painel de monitoramento pessoal de consumo do OpenAI Codex e do Anthropic Claude Code.

O sistema será utilizado principalmente em um Motorola One Vision antigo, que ficará permanentemente ligado sobre uma mesa, funcionando como um dispositivo dedicado de telemetria de inteligência artificial.

Não desenvolva um dashboard administrativo convencional. Desenvolva uma experiência semelhante a um painel de instrumentos, com informações legíveis à distância, gráficos circulares, atualização automática e excelente aproveitamento vertical da tela.

O projeto deverá ser funcional de ponta a ponta, utilizando dados reais sempre que disponíveis.

## 2. Ambiente existente

Considere a seguinte infraestrutura:

- NAS com Docker e Portainer.
- Cloudflare Tunnel para exposição dos serviços.
- Computador Windows denominado HONDA-PC.
- Codex CLI e Claude Code executados localmente.
- Motorola One Vision como dispositivo de visualização.
- Resolução física de 1080 × 2520 pixels, proporção 21:9.
- Utilização predominantemente em orientação retrato.

O sistema deverá funcionar sem depender da instalação de um aplicativo Android nativo.

## 3. Stack tecnológica

Utilize:

- React.
- Vite.
- TypeScript.
- Tailwind CSS.
- Recharts e SVG para visualizações.
- Fastify para o backend.
- SQLite com armazenamento persistente.
- Node.js e TypeScript para o agente coletor.
- Server-Sent Events para atualizações em tempo real.
- Docker Compose.
- PWA para instalação na tela inicial do Android.

Organize o projeto como um monorepo:

```text
stt-ai-usage/
  apps/
    dashboard/
    api/
    collector/
  packages/
    contracts/
    providers/
  infrastructure/
  docs/
  docker-compose.yml
```

Evite dependências desnecessárias e complexidade arquitetural incompatível com um serviço pessoal.

## 4. Investigação das fontes de dados

Antes de implementar os coletores, investigue as versões instaladas do Codex CLI e do Claude Code, suas documentações oficiais e os formatos reais de armazenamento local.

Investigue também projetos open source como ccusage e ferramentas equivalentes de monitoramento de consumo do Codex.

Avalie o reaproveitamento de parsers existentes, considerando suas licenças e compatibilidade.

### Codex

Investigue:

- Diretório `~/.codex/`.
- Arquivos de sessões.
- Registros JSONL.
- Eventos relacionados ao consumo de tokens.
- Tokens de entrada e saída.
- Tokens de cache.
- Tokens de raciocínio, quando disponíveis.
- Informações de rate limit.
- Janelas de utilização.
- Percentuais de utilização da assinatura.
- Horários de renovação dos limites.

### Claude Code

Investigue:

- Diretório `~/.claude/`.
- Diretórios de projetos e sessões.
- Registros JSONL.
- Tokens de entrada e saída.
- Cache creation tokens.
- Cache read tokens.
- Modelos utilizados.
- Informações de utilização da assinatura, quando acessíveis por mecanismos suportados.
- Janelas de utilização e respectivos horários de renovação.

Não assuma que todos esses dados estão disponíveis.

Não invente endpoints, formatos de arquivos, percentuais ou limites.

Não extraia credenciais de autenticação nem utilize endpoints privados não autorizados.

Caso uma métrica não esteja disponível, apresente explicitamente seu estado como indisponível.

## 5. Separação entre tokens e limites

O sistema deverá distinguir claramente:

1. Consumo absoluto de tokens.
2. Percentual de utilização da assinatura.
3. Limites de utilização por janela.
4. Limites semanais.
5. Estimativa de custo equivalente via API.

Não calcule percentuais de utilização da assinatura simplesmente dividindo o consumo de tokens por um limite arbitrário.

Os limites de utilização podem seguir regras diferentes do consumo absoluto de tokens.

Caso não seja possível obter o percentual real de utilização, permita configurar uma meta pessoal de tokens, identificando-a claramente como meta personalizada.

Nunca apresente estimativas como informações oficiais do provedor.

## 6. Agente coletor

Desenvolva um agente leve que possa ser executado em segundo plano no Windows.

Responsabilidades:

- Identificar instalações locais dos provedores.
- Monitorar arquivos de sessões.
- Realizar leitura incremental.
- Detectar novos eventos.
- Normalizar métricas.
- Evitar duplicidade de registros.
- Diferenciar contadores cumulativos de eventos incrementais.
- Enviar dados ao backend.
- Realizar reconexão automática.
- Manter uma fila local em caso de indisponibilidade do NAS.
- Enviar heartbeat periodicamente.
- Permitir importação inicial do histórico disponível.

O agente não deverá transmitir prompts, respostas, código-fonte, conteúdo de conversas ou credenciais.

Transmita exclusivamente metadados necessários para a telemetria.

Forneça scripts PowerShell para instalação, configuração, inicialização automática e desinstalação.

O agente deverá iniciar automaticamente após o login no Windows.

Prepare a arquitetura para que futuramente outros computadores possam enviar métricas ao mesmo servidor.

## 7. Backend

Implemente uma API responsável por:

- Receber eventos dos coletores.
- Validar autenticação.
- Persistir métricas.
- Agregar consumo por período.
- Agregar consumo por provedor.
- Agregar consumo por modelo.
- Registrar estado dos limites.
- Monitorar disponibilidade dos agentes.
- Disponibilizar atualizações via SSE.

Endpoints sugeridos:

```text
POST /v1/telemetry/batch
POST /v1/agents/heartbeat

GET /v1/usage/summary
GET /v1/usage/timeline
GET /v1/usage/providers
GET /v1/usage/models
GET /v1/usage/limits
GET /v1/agents
GET /v1/events

GET /health
```

Utilize contratos TypeScript compartilhados entre backend, frontend e coletor.

Implemente idempotência, validação de payloads, autenticação e persistência de timestamps em UTC.

Apresente os dados no fuso America/Sao_Paulo.

## 8. Identidade visual

Crie uma identidade própria para o STT AI Usage.

A direção visual deverá combinar:

- Instrumentação digital.
- Telemetria.
- Minimalismo.
- Dark mode.
- Design tecnológico sofisticado.
- Gráficos circulares.
- Tipografia numérica de alta legibilidade.

Paleta:

- Fundo principal: `#0C1017`.
- Superfícies: `#151B25`.
- Codex: verde esmeralda.
- Claude Code: terracota ou laranja suave.
- Texto principal: branco suave.
- Texto secundário: cinza azulado.

Evite gradientes exagerados, glassmorphism excessivo, sombras desnecessárias e aparência genérica de templates administrativos.

Utilize números tabulares para evitar movimentações do layout durante atualizações.

## 9. Dashboard principal

O dashboard deverá ser otimizado prioritariamente para o Motorola One Vision.

### Cabeçalho

Apresente:

- Identidade STT AI Usage.
- Horário atual.
- Data.
- Indicador de conexão.
- Estado da última sincronização.

### Indicadores circulares

Crie dois grandes indicadores circulares, posicionados lado a lado.

Um para Codex e outro para Claude Code.

Cada indicador deverá apresentar:

- Nome do provedor.
- Percentual de utilização real, quando disponível.
- Anel de progresso.
- Quantidade de tokens consumidos hoje.
- Estado do provedor.
- Identificação da janela de utilização representada.

Quando o percentual real não estiver disponível, utilize o anel para representar uma meta pessoal configurada ou apresente um estado neutro.

Os gráficos deverão possuir transições suaves e discretas.

### Consumo total

Apresente:

- Total de tokens consumidos hoje.
- Tokens de entrada.
- Tokens de saída.
- Tokens de cache.
- Comparação com o dia anterior, quando houver histórico suficiente.

### Histórico de consumo

Crie um gráfico compacto de barras representando o consumo por hora nas últimas 24 horas.

Diferencie visualmente Codex e Claude Code.

Permita alternar entre:

- Hoje.
- Últimas 24 horas.
- Últimos 7 dias.
- Últimos 30 dias.

### Limites dos provedores

Crie uma seção compacta para cada provedor.

Apresente, quando disponível:

- Utilização da janela atual.
- Utilização semanal.
- Barras de progresso.
- Contagem regressiva para renovação.
- Data da última atualização da informação.

A contagem regressiva deverá ser calculada no frontend, sem necessidade de consultar o backend a cada segundo.

### Atividade atual

Apresente discretamente:

- Último evento recebido.
- Modelo utilizado recentemente.
- Consumo recente.
- Estado do coletor.

Diferencie atividade recente de uma execução comprovadamente em andamento.

Não apresente uma sessão como ativa apenas porque existe um arquivo de log.

## 10. Modo monitor permanente

Implemente um modo dedicado chamado **Ambient Mode**.

Esse modo deverá:

- Ocultar menus e configurações.
- Aproveitar toda a altura disponível.
- Priorizar indicadores circulares.
- Evitar rolagem na tela principal sempre que possível.
- Atualizar automaticamente.
- Utilizar Screen Wake Lock API quando suportada.
- Solicitar novamente o wake lock quando necessário.
- Reconectar automaticamente ao backend.
- Reduzir animações quando não houver alterações.
- Apresentar dados em cache durante desconexões, identificando-os como desatualizados.
- Permitir redução automática da luminosidade visual durante horários configurados.
- Evitar elementos excessivamente brilhantes.

Implemente pequenas variações discretas de posicionamento ou um modo de descanso configurável para reduzir a exposição prolongada a elementos estáticos.

O Ambient Mode deverá ser a experiência padrão do dispositivo.

Não dependa de funcionalidades disponíveis exclusivamente em versões recentes do Android. Valide a compatibilidade com o navegador efetivamente instalado no Motorola One Vision.

## 11. PWA

Configure:

- Web App Manifest.
- Ícone próprio.
- Service Worker.
- Instalação na tela inicial.
- Display standalone.
- Orientação portrait.
- Cache dos recursos estáticos.
- Recuperação após perda de conexão.
- Página offline.

Não apresente dados armazenados em cache como se fossem dados atualizados em tempo real.

## 12. Segurança

O serviço é de uso exclusivamente pessoal.

Proteja o dashboard por autenticação ou Cloudflare Access.

Implemente autenticação independente para os agentes coletores utilizando API Keys revogáveis.

Não exponha publicamente:

- Logs originais.
- Credenciais dos provedores.
- Tokens de autenticação.
- Conteúdo das sessões.
- Caminhos locais sensíveis.

Não armazene informações que não sejam necessárias ao funcionamento do sistema.

## 13. Configurações

Crie uma tela secundária e discreta para:

- Configurar metas pessoais de tokens.
- Configurar períodos de atualização.
- Ativar ou desativar Ambient Mode.
- Configurar horário de descanso.
- Consultar estado dos coletores.
- Consultar disponibilidade das métricas.
- Configurar retenção do histórico.

Não transforme essa tela no foco principal do produto.

## 14. Testes

Implemente testes automatizados para:

- Parsing dos registros dos provedores.
- Eventos duplicados.
- Contadores cumulativos.
- Registros incompletos.
- Rotação de arquivos.
- Reconexão dos agentes.
- Agregação de tokens.
- Conversão de fuso horário.
- Autenticação.
- Estados indisponíveis.
- Atualizações SSE.

Utilize Playwright para validar o dashboard em diferentes viewports mobile, incluindo proporção 21:9.

Valide também o comportamento com conexões lentas e indisponibilidade temporária do backend.

## 15. Deploy

Entregue:

- Dockerfiles.
- Docker Compose.
- `.env.example`.
- Volumes persistentes.
- Health checks.
- Scripts de instalação do coletor Windows.
- Documentação de configuração.
- Instruções para integração com Cloudflare Tunnel.
- Instruções para instalação da PWA no Motorola One Vision.

O backend e o frontend deverão ser hospedados no NAS.

O coletor deverá ser executado no computador onde o Codex e o Claude Code são utilizados.

## 16. Critérios de aceite

O MVP será considerado concluído quando:

1. O dashboard estiver funcional no NAS.
2. O coletor estiver executando no Windows.
3. O consumo real do Codex estiver sendo registrado.
4. O consumo real do Claude Code estiver sendo registrado.
5. Os gráficos forem atualizados automaticamente.
6. Os registros sobreviverem a reinicializações.
7. Eventos duplicados não alterarem os totais.
8. O dashboard estiver otimizado para o Motorola One Vision.
9. A PWA puder ser instalada no dispositivo.
10. Métricas indisponíveis forem corretamente identificadas.
11. O serviço estiver protegido contra acesso não autorizado.

## 17. Diretrizes de execução

Não encerre o trabalho após criar a estrutura inicial do projeto.

Investigue, implemente, execute, teste, corrija e valide o fluxo completo.

Dados simulados poderão ser utilizados exclusivamente para desenvolvimento visual e testes, devendo estar claramente identificados.

Não considere uma integração concluída enquanto ela estiver utilizando mocks.

Caso encontre limitações técnicas nas fontes de dados, implemente todas as métricas realmente acessíveis e documente as limitações restantes.

Ao finalizar, apresente um relatório contendo:

- Arquitetura implementada.
- Fontes de dados efetivamente utilizadas.
- Métricas disponíveis por provedor.
- Métricas indisponíveis e justificativas.
- Testes executados.
- Evidências do funcionamento.
- Instruções de deploy.
- Pendências que realmente dependam de intervenção humana.

Priorize um produto pequeno, confiável, visualmente refinado e funcional.
