# Changelog

Todas as mudanças notáveis deste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e este projeto adere ao [Semantic Versioning](https://semver.org/lang/pt-BR/).

## [Unreleased]

### Adicionado

- **`zs vault`: cofre de segredos da conta.** `zs vault set <nome>` cria um segredo ou adiciona uma versão (o valor vem de um prompt sem eco ou da entrada padrão, nunca de argumento), `zs vault list` mostra versões e apps com acesso (sem valores), `zs vault rm <nome>` apaga (o backend recusa enquanto houver grants), `zs vault grant <nome> <app> [--as VAR] [--previous]` expõe o segredo ao app como variável de ambiente, `zs vault revoke <app> <VAR>` remove o acesso e `zs vault audit [nome]` lista a atividade, incluindo as entregas aos nodes. Os grants valem no próximo `zs deploy`. Precisa do backend com o cofre ligado (ADR 0021). Os comandos `zs secrets` (segredos por app) não mudaram.

## [0.19.2] - 2026-12-08

### Corrigido

- **`zs login` voltou a aceitar o e-mail digitado.** Desde a 0.18.0 todo prompt de linha (e-mail, confirmações) devolvia resposta vazia e o login falhava com "invalid email format" mesmo com o e-mail certo. A resposta digitada agora é lida corretamente.

## [0.19.1] - 2026-12-08

### Corrigido

- **`zs login` não falha mais com "invalid email format" em e-mails válidos.** Espaços nas pontas, quebra de linha, sequências de escape do terminal (como os marcadores que alguns terminais colocam ao colar texto) e caracteres invisíveis copiados de páginas web ou PDFs agora são removidos antes de enviar o e-mail, inclusive com `--email`.

## [0.19.0] - 2026-11-30

### Adicionado

- **`zs secrets reveal <app> <KEY> [--otp código] [-o arquivo]` mostra o valor de um secret.** Pede um código 2FA novo a cada uso (TOTP ou de recuperação; `--otp` para scripts) e exige 2FA ativo na conta. Não funciona com chave de API, só com a sessão do `zs login`. O valor sai sozinho no stdout (aviso no stderr); com `-o` vai para um arquivo novo em modo 600, que não sobrescreve um existente. Serve para migrar um app para outra plataforma.

- **`zs db dump <nome-ou-id> [-o arquivo] [--force]` baixa o último dump guardado de um banco gerenciado como arquivo.** Serve para levar o banco para outro servidor: formato custom do `pg_dump` (carregue com `pg_restore`) no Postgres e SQL do `mysqldump` no MySQL. O comando pede o preparo à plataforma, espera até 10 min e baixa o arquivo (permissão 0600, conferido por tamanho e SHA-256, só entra no lugar se estiver íntegro). Não sobrescreve um arquivo existente sem `--force`. Vale para o dono e para admin, e funciona mesmo com o banco em ERROR; o dump é o último guardado, então o que foi gravado depois dele não vem. O limite é de 256 MB por padrão (acima disso o comando avisa e sugere `zs db tunnel` com `pg_dump`) e um novo pedido só é aceito 2 min depois do anterior. Exige backend com o endpoint e um node com agent 0.24.0 ou mais novo.

## [0.18.0] - 2026-11-23

### Alterado

- A ajuda de `zs storage keys revoke` deixa de prometer rejeição em segundos: um node offline continua aceitando a chave revogada até voltar a conectar.

### Adicionado

- Novo comando `zs storage` para o object storage S3 gerenciado (EPIC-20, ADR 0019). `zs storage create <nome> [--quota-gb N] [--egress-quota-gb N]` cria a instância e mostra endpoint, região e o par de chaves inicial, com o secret exibido uma única vez, avisos de guarda e exemplos de `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` e `AWS_ENDPOINT_URL`. `zs storage list` e `zs storage info <nome>` mostram status, quota, uso, egress do mês, se as escritas estão bloqueadas por quota, e a cópia de reserva em linguagem simples com a janela de perda (RPO). `zs storage usage <nome>` mostra o uso medido por dia (medido, ainda sem cobrança). `zs storage delete <nome>` pede confirmação (`--yes` pula). `zs storage keys list|create [--label]|revoke <keyId>` gerencia as chaves; revogar a última chave ativa avisa que a instância para de responder até criar outra. O secret é impresso uma única vez (criação da instância ou da chave), com aviso para não versionar, e nunca em `keys list`. `delete` e `keys revoke` resolvem o alvo antes de perguntar e mostram nome e id completo; aceitam nome exato, id completo ou prefixo de id com pelo menos 8 caracteres (mesmo com `--yes`), e recusar ou não responder a pergunta termina com código de saída diferente de zero. Revogar uma chave já revogada só avisa. Se `create` não receber resposta (timeout ou rede), o CLI avisa que a instância pode ter sido criada e indica `zs storage list` e `zs storage keys create`; se a instância ainda não estiver `RUNNING`, avisa para esperar. `zs` sem terminal (stdin fechado) agora recusa a confirmação em vez de sair em silêncio.

## [0.17.0] - 2026-11-02

### Adicionado

- Novo comando `zs wallet` (ADR 0009 e 0016) para a carteira da conta em reais. `zs wallet` (ou `zs wallet show`) mostra o saldo, o modo de pagamento, o parcial do mês com a projeção até o fim do mês e a quantidade de faturas fechadas; tudo isso é demonstrativo e nada é debitado da carteira. No modo TEST o comando avisa que nenhum dinheiro real é cobrado e lembra o cartão de teste `4242 4242 4242 4242`. `zs wallet history [--limit N]` lista o extrato (data, tipo, valor com sinal e nota ou referência), do mais novo para o mais antigo; `N` vai de 1 a 200, o mesmo limite do backend. Um subcomando digitado errado (`zs wallet hsitory`) falha em vez de cair no `show`.
- Novo comando `zs wallet add <valor>` para adicionar crédito por cartão via Stripe Checkout. O valor é em reais (`50`, `50.00`, `50,00`, também `1.234,56`) e é convertido para centavos inteiros sem erro de ponto flutuante; valores ambíguos como `1.234` ou com mais de duas casas decimais são recusados, e o valor é conferido contra os limites da plataforma antes de criar o checkout. O CLI imprime a URL, tenta abrir o navegador (`--no-open` desliga) e acompanha o pagamento a cada 3 segundos por até 5 minutos, mostrando o novo saldo quando confirma ou avisando se o checkout expirou ou foi rejeitado (`--no-wait` desliga a espera). Ctrl+C encerra a espera na hora, mesmo com uma consulta em andamento, e avisa que o crédito ainda será lançado quando o pagamento for confirmado, pois depende do webhook e não do CLI. Para scripts, o código de saída é 0 só quando o pagamento é confirmado: 1 se o checkout expirou, foi rejeitado ou a espera acabou sem confirmação, e 130 com Ctrl+C. Com o gateway desligado (modo DISABLED) o comando falha com mensagem clara. Requer sessão de login: com chave de API o comando falha antes de qualquer chamada, explicando que é preciso `zs login` (a leitura com `show` e `history` continua funcionando com chave de API). Também requer o backend com a carteira publicada.

- `zs db list` mostra as réplicas como `vivas/alvo` (ex.: `0/1`, `1/1 streaming`) e, para cada banco com réplica faltando, uma linha com o motivo dado pela plataforma (nenhum node elegível, só nodes seus, nenhum provedor terceiro liberado para hospedar bancos, primário offline, espera após falha, banco sem material de replicação). `zs db create` e `zs db replicas` mostram o mesmo. A nota só aparece com o banco em RUNNING, mostra a data da última verificação quando não é de hoje e usa um texto genérico para um motivo que esta versão ainda não conhece. Contra um backend sem o campo `replicaPlacement` (antes do deploy ou num rollback), o CLI refaz a consulta sem ele e segue com a contagem antiga, então `zs db *` e `zs deploy` com `database:` continuam funcionando.

### Corrigido

- **A release dos binários voltou a publicar.** O job de assinatura do macOS rodava no runner `macos-14`, que o GitHub está desligando (falhas programadas antes da aposentadoria em 2/11/2026) e cancelava a release inteira; agora usa `macos-15`, também Apple Silicon.

### Alterado

- A mensagem para campo que o backend não conhece ("requires a newer ZeroServer backend") deixou de atribuir todo caso ao catálogo de IA (ZSC-210).

- A ajuda de `zs deploy --replicas` e `zs scale` e o README passam a dizer o teto do beta (4 réplicas por app, cada uma em um node diferente; acima disso a plataforma roda 4 e avisa) e que o redeploy de app com réplicas é rolling com drain de requisições. Nenhuma validação nova no CLI: o teto continua sendo decisão do backend.

## [0.16.0] - 2026-10-30

### Adicionado

- Novo comando `zs db tunnel <nome> [--port <n>]` (ADR 0014): abre um listener apenas nos loopbacks `127.0.0.1` e `::1`, nunca na rede (ouvir também em `::1` impede que outro processo em `0.0.0.0`/`::`, como o Docker Desktop publicando 5432, receba as conexões de `localhost`; se qualquer um dos dois binds falhar por motivo diferente de IPv6 indisponível, o comando aborta; porta padrão do motor, 5432 no Postgres e 3306 no MySQL; `--port` troca, e se a porta estiver ocupada o comando falha com mensagem clara, sem escolher outra por conta própria) e leva cada conexão local ao banco por WebSocket sobre TLS (`wss://db.zeroserver.cc`). Cada conexão pede um ticket novo e de uso único (mutation `openManagedDatabaseTunnel`), então clientes simultâneos são independentes. O comando mostra host e porta, e o banco e o usuário (vindos do ticket, sem buscar a connection string com a senha) na primeira conexão; nunca imprime a senha (ela continua em `zs db connection <nome>`), encerra limpo com Ctrl+C e fecha conexões ociosas após 15 minutos. Recusas do servidor (ticket expirado, não é o dono, limite de túneis, banco inalcançável) viram mensagens legíveis. Handshake que falha (recusado, DNS, não 101) rejeita em vez de travar, e abrir o túnel tem limite de 15 segundos. A URL do túnel vinda do servidor precisa ser `wss://` (`ws://` só em loopback, para desenvolvimento). Se a primeira tentativa de uma conexão fecha com 4504 (banco inalcançável, comum na primeira conexão porque o backend anexa o sidecar de relay de forma assíncrona) antes de o servidor enviar qualquer byte, o CLI tenta de novo até 3 vezes com 2 segundos de espera, com ticket e WebSocket novos, mantendo o socket local pausado e reenviando os bytes que o cliente já mandou; 4401, 4403 e 4429 nunca são repetidos, nem uma conexão que já recebeu dados do servidor, e a espera é interrompida se o cliente local sair ou no Ctrl+C. Ao receber o fechamento 4429 (limite de túneis por conta) a mensagem sai uma vez, menciona pools de conexão e novas conexões locais são recusadas por 5 segundos sem chamar a API, evitando queimar o rate limit. Usa o `WebSocket` global do Node 22, o mesmo que o binário `pkg` embute, então não há dependência nova. Requer o backend com a mutation publicada.

### Alterado

- `zs db connection <nome>` mostra só a URL interna e aponta para `zs db tunnel` para conectar da sua máquina. A query deixou de enviar o argumento `public`.
- `zs db list` perde a coluna `Public`, e as queries de bancos deixam de selecionar `publicAccess`, `publicPort` e `publicHost` (campos depreciados no backend).

### Removido

- Comandos `zs db expose` e `zs db unexpose` e o endpoint TCP público dos bancos gerenciados, substituídos pelo túnel. Bancos que estavam expostos passam a ser acessados por `zs db tunnel`.

## [0.15.0] - 2026-10-20

### Adicionado

- Novo subcomando `zs db replicas <nome> <0-2>` para mudar quantas réplicas de leitura um banco gerenciado mantém (mutation `setManagedDatabaseReplicas`). Subir cria as cópias em segundo plano em outros nodes; descer remove as excedentes. Cada réplica em execução é cobrada. Requer backend com a mutation publicada.

## [0.14.1] - 2026-10-08

### Adicionado
- `zs deploy` acompanha a nova tentativa em outros nodes: quando o backend reprovisiona a app depois de uma falha ao subir (até 5 nodes), a barra de progresso mostra `RESCHEDULING (Attempt N/5 failed ...)` e o tempo de espera passa de 3 para até 30 minutos só enquanto esse ciclo roda; sem ele o limite continua em 3 minutos. Requer o backend com o PR zsc-backend#156; contra um backend anterior nada muda.
- Quando o deploy falha, estoura o tempo ou termina em estado inesperado e o deployment não traz erro, o CLI passa a imprimir `Details:` com as últimas linhas do log da instância (por exemplo "Failed to start on 5 different nodes, giving up. Last error: ..."), em vez de só mandar rodar `zs logs`. Os status `RESCHEDULING` e `RESTORING` ganham cor em `zs list`.
- Suporte a réplicas (alta disponibilidade multi-instância, ADR 0011): o `zs.yaml` aceita o campo opcional `replicas` (inteiro a partir de 1, validado localmente com a mesma régua de erros do restante do manifesto), `zs deploy --replicas <n>` sobrescreve o valor do manifesto, e o novo comando `zs scale <app> <n>` muda a quantidade sem fazer deploy, mostrando o desejado, o efetivo e o que está rodando, além dos avisos da plataforma (por exemplo, app com volume ou banco gerenciado que continua com 1 réplica). Depois de um deploy com réplicas pedidas, a CLI imprime o mesmo resumo, o custo (cada réplica é uma instância cobrada, N vezes o preço por instância-hora) e o lembrete de que a app precisa ser stateless e sem sticky sessions. O `replicas` só vai no deploy quando você pede (flag ou manifesto), então um deploy comum mantém o valor guardado, e os campos novos de `Application` só são consultados nesses fluxos: contra um backend sem o recurso, `zs deploy`, `zs list`, `zs logs` e os demais comandos seguem iguais, e os fluxos com réplicas falham com "This backend does not support replicas yet" em vez do erro cru do GraphQL. Requer o backend com o PR zsc-backend#144 e a funcionalidade ligada na plataforma.
- Redeploy rolling de apps com réplicas (as réplicas atualizam uma de cada vez): o `zs deploy` espera só o deployment da instância que ele iniciou (a primeira réplica) e não as demais, que ficam em fila com o status `QUEUED` (também exibido no `zs deployments`), para que um rollout longo não estoure o tempo de espera. Quando a primeira réplica termina com sucesso e ainda há réplicas na fila, o CLI imprime o aviso informativo "Rolling update in progress: N more replica(s) will update one at a time in the background" com a dica de `zs deployments <app>` e termina com código 0. Se a primeira réplica falhar ou sofrer rollback, o código de saída segue sendo 1 e o CLI avisa que as réplicas restantes não serão atualizadas (o backend cancela a fila). Contra um backend sem `QUEUED` nada muda.
- Endpoint público opt-in para Managed Databases (backend em produção): novos subcomandos `zs db expose <nome>` e `zs db unexpose <nome>`, que chamam a mutation `setManagedDatabasePublicAccess` e confirmam com o endpoint resultante (`host:porta` do gateway) ou com a mensagem de fechamento. Erros do backend (banco não running, agent do node sem suporte) sobem sem alteração.
- `zs db list` ganha a coluna `Public`, que mostra o endpoint público `host:porta` (ex.: `db.zeroserver.cc:15432`) quando o banco está exposto, `-` quando não está e `pending` se a exposição ainda não tem porta alocada.
- `zs db connection <nome>` exibe também a connection string pública quando o banco está exposto: busca via `managedDatabaseConnectionString(id, public: true)` e apresenta as duas URLs rotuladas (`Internal:` / `Public:  `), com o mesmo aviso de credenciais. Sem exposição, a saída segue sendo a URL interna crua na primeira linha (compatível com scripts).
- O tipo `ManagedDatabase` e as queries de databases passam a selecionar `publicAccess`, `publicPort` e `publicHost` (sincronia com o schema do backend).
- `zs ai create --vram-mb <mb>`: flag opcional que limita quanta VRAM de GPU o serviço de inferência reserva (offload parcial; mais lento, mas permite que vários serviços dividam um node com GPU). O valor precisa ser um inteiro positivo e só é enviado como `vramBudgetMb` na mutation quando informado; omitindo a flag, o serviço pede offload total (comportamento anterior). Requer backend com o campo `vramBudgetMb` no `CreateInferenceServiceInput` (branch `feat/inference-vram-budget`).
- `zs ai list` e `zs ai status <nome>` exibem o orçamento de VRAM e as camadas de GPU derivadas pelo backend (`vramBudgetMb`/`gpuLayers`) quando presentes: nova coluna `VRAM` na tabela (`<budget> MB (<layers> layers)`, ou `-` em offload total) e linha `VRAM:` no detalhe do serviço.
- Catálogo híbrido de modelos AIaaS (ZSC-210): `zs ai models --search <termo>` busca repos GGUF direto no Hugging Face (tabela com repo, downloads, likes e licença, com hint do próximo passo), e o novo subcomando `zs ai files <owner/repo>` lista os arquivos GGUF na raiz do repo (nome, tamanho em GB e marca `*` no quant recomendado pela plataforma), com hint de uso no `--model`.
- `zs ai create --model` passa a aceitar, além do id do catálogo curado, um spec Hugging Face `owner/repo[:arquivo.gguf]` (ex.: `bartowski/Qwen2.5-7B-Instruct-GGUF:Qwen2.5-7B-Instruct-Q4_K_M.gguf`); omitindo `:arquivo` a plataforma escolhe o quant recomendado. O CLI faz apenas uma validação leve de formato (quando o valor contém `/`), pois o backend é a autoridade de validação (gated, split, oversize) e suas mensagens sobem sem alteração. O nome default do serviço continua DNS-safe a partir do spec.

### Alterado
- A espera do `zs deploy` passa a olhar só os deployments da própria instância (a query de histórico agora seleciona `instanceId`, campo que já existia no backend) e busca até 20 deployments em vez de 5, para enxergar a fila de um rollout com réplicas.
- O tipo `AiModel` e a query `aiModels` passam a incluir o campo `curated` (sincronia com o schema do backend, ZSC-210). Requer backend com `searchHfModels`/`hfModelFiles` (PR #126).

### Corrigido
- `zs deploy` agora termina com código de saída 1 quando o deploy falha (`FAILED`), sofre rollback (`ROLLED_BACK`), estoura o tempo de espera por um status final ou termina com a instância fora de `RUNNING`. Antes a mensagem "Deploy failed" era impressa mas o código de saída era 0, então pipelines de CI (ex.: GitHub Actions) seguiam verdes com a aplicação revertida ou fora do ar.
- Erros de validação de schema do GraphQL (campo inexistente no backend, ex.: CLI novo contra backend antigo sem o catálogo híbrido) agora são traduzidos em mensagem clara orientando que a versão do CLI requer um backend mais novo, em vez do erro cru `Cannot query field ...`.
- Dados remotos exibidos em tabelas (resultados do Hugging Face, catálogo, serviços e tokens) passam por sanitização de caracteres de controle (inclui sequências ANSI e quebras de linha), evitando injeção de escape no terminal ou quebra de layout a partir de payload malicioso ou corrompido.
- `zs db list` não conta mais cópias de réplica substituídas (`stale`/`failed`, aguardando a limpeza do reconcile do backend) como réplicas ativas: a coluna `Replicas` mostra só a topologia viva (ex.: `1 streaming`), com as cópias antigas num sufixo discreto (`+N pending cleanup`). Antes, um banco criado com 1 réplica podia exibir "3 failed" ao acumular tentativas de provisionamento já substituídas. Quando não resta nenhuma cópia viva o resumo fica vermelho (`0 (failed, replacing)`), mantendo o sinal de HA degradado enquanto o backend comissiona a substituta.

### Seguranca
- Mensagens de erro vindas do backend são truncadas em 500 caracteres (com `...`) antes de impressão, como defesa contra payloads longos demais.

## [0.13.0] - 2026-08-21

### Adicionado
- Serviço de inferência gerenciado (AIaaS, Sprint 20): novo grupo de comandos `zs ai` para developers. `zs ai models` (alias `catalog`) mostra o catálogo público de modelos (id, nome, tamanho, VRAM mínima, contexto, backends cuda/rocm/cpu e licença); `zs ai list` (alias `ls`) lista os serviços de inferência do owner (nome, modelo, status, endpoint, node); `zs ai create --model <id> [--name <nome>]` provisiona um serviço de inferência e exibe o endpoint junto do token inicial de API, com aviso de que o valor só é mostrado uma única vez; `zs ai status [nome]` detalha um serviço, incluindo os metadados dos tokens (id, label, hint, createdAt — nunca o valor), e sem argumento lista os serviços como o `zs ai list`; `zs ai token add <nome> --label <l>` emite um novo token (valor exibido uma única vez), `zs ai token list <nome>` lista labels e hints, e `zs ai token revoke <nome> <tokenId>` revoga com confirmação interativa (pulável com `-y`), aceitando prefixo único de id; `zs ai delete <nome>` remove o serviço com confirmação. Os comandos que recebem alvo resolvem por nome exato ou prefixo único de id via `myInferenceServices`, com erro claro em ambiguidade ou inexistência. A negação pela allowlist do beta fechado é traduzida em mensagem clara orientando como pedir acesso, e as operações de token avisam que o serviço reinicia brevemente para aplicar a mudança.

### Alterado
- (a entrada `zs ai` acima já reflete a semântica final: o catálogo público saiu de `zs ai list` para `zs ai models`, e `zs ai list` passou a listar os serviços do owner, seguindo a convenção do `zs db list`.)
- `zs ai create --name` passa a validar o nome no cliente (regex DNS-safe, mesmo formato exigido pelo backend por virar parte do hostname público), falando cedo com erro claro em vez de depender da resposta do servidor.
- `zs ai token revoke` e `zs ai delete` sem `-y` em terminal não interativo (stdin sem TTY, ex.: CI) agora falham com erro claro orientando o uso de `-y`, em vez de travar indefinidamente ou sair com código 0 sem executar nada.

## [0.12.2] - 2026-08-19

### Adicionado
- Novo grupo de comandos `zs secrets` para gerenciar secrets por aplicação: `set <app> <KEY>` lê o valor por prompt oculto (TTY) ou stdin, nunca como argumento posicional (histórico do shell); `list <app>` mostra apenas chave, hint mascarado (`****xxxx`) e data de atualização (a API é write-only e nunca devolve o valor); `delete <app> <KEY>` pede confirmação interativa, pulável com `-y/--yes` para CI; `import <app> <arquivo.env>` faz upsert em lote reusando o parser de `.env` do deploy, reportando linhas malformadas sem abortar o lote e, ao final, lembra que o arquivo de origem segue com os valores em plaintext (remover ou manter fora do git). `set` e `delete` validam o formato da `KEY` localmente antes de qualquer chamada de rede. O argumento `<app>` aceita nome ou id da aplicação (o helper compartilhado `resolveApplicationByName` passou a aceitar id como fallback).

### Alterado
- O parser de `.env` (`parseEnvFile`, usado por `zs secrets import` e pelos `envFile` do `zs.yaml` no deploy) passa a aceitar o prefixo opcional `export ` (`export KEY=VALUE`), alinhando o comportamento com o parser do website. Antes essas linhas eram reportadas como malformadas.

### Seguranca
- `minimatch` 9.x pinado em `^9.0.7` via `pnpm.overrides` (Dependabot alert 11, ReDoS por backtracking combinatório em GLOBSTARs não adjacentes, GHSA; dependência dev transitiva do `@typescript-eslint`, resolvia 9.0.3). A linha 3.x não é afetada pelo advisory.

### Corrigido
- `pnpm lint` dentro de um worktree aninhado (`.worktrees/<branch>`) não falha mais com "couldn't determine the plugin @typescript-eslint uniquely": o `.eslintrc.js` agora tem `root: true`, impedindo que o eslint carregue também o config do checkout pai.

### Alterado
- Os artifacts intermediários do workflow de release (handoff de binários entre jobs) agora expiram em 1 dia (`retention-days: 1`), para limitar o storage de artifacts de Actions.

### Adicionado
- Setup de ESLint que faltava para o script `pnpm lint` (quebrava com `eslint: command not found` desde sempre): `.eslintrc.js` e `.prettierrc` no mesmo padrão do `zsc-backend` (eslint 8, `@typescript-eslint` 6, integração prettier) e step `Lint` no CI, entre build e testes. O código foi normalizado com `eslint --fix` (formatação prettier, sem mudança de comportamento) e os 5 erros reais foram corrigidos: import não usado em teste, destructure intencional coberto por `ignoreRestSiblings`/`varsIgnorePattern` e blocos `catch` vazios documentados. Restam 105 warnings de `no-explicit-any` (nível warn, mesmo padrão do backend).

### Seguranca
- Dependências de desenvolvimento atualizadas para fechar 5 alertas de vulnerabilidade (nenhuma afeta o binário distribuído, que só carrega dependências de produção): `js-yaml` 3.14.2 -> 3.15.x (CVE-2026-59869 alto, CVE-2026-53550 médio; DoS por merge keys em YAML), `brace-expansion` 1.1.15 -> 1.1.16+ (CVE-2026-13149 alto; DoS por expansão exponencial de `{}`), `esbuild` 0.27.7 -> 0.28.x via bump do `@yao-pkg/pkg` 6.20 -> 6.22 (GHSA-g7r4-m6w7-qqqr baixo; path traversal do dev server no Windows, servidor que o CLI não usa) e `tar` 7.5.19 -> 7.5.21+ (GHSA-r292-9mhp-454m moderado). Fixos aplicados via `pnpm.overrides` no `package.json`; `pnpm audit` passa a reportar zero vulnerabilidades.

### Alterado
- Workflows de CI (`ci.yml` e `release.yml`) passam a cancelar runs obsoletos do mesmo ref (`concurrency` com `cancel-in-progress`, grupo por workflow+ref) e o CI deixa de disparar para mudanças apenas em arquivos Markdown (`paths-ignore: ['**.md']` no push/pull_request) e o trigger de push fica restrito à `main` (antes, pushes em branches `feature/**`/`fix/**` disparavam um run duplicado do mesmo trabalho do PR). Reduz o consumo de minutos do GitHub Actions.

## [0.12.1] - 2026-08-05

### Adicionado
- Múltiplas contas logadas (perfis de sessão): cada perfil vira uma sessão independente em `~/.config/zsc/sessions/<perfil>.json` (mode 0600), com usuário/email gravados no login. O perfil ativo é resolvido por precedência: flag global `--profile` > env `ZS_PROFILE` > campo `session` do `zs.toml` (ao lado do `zs.yaml`, commitável) > default global definido por `zs session use <perfil>` > perfil `default`. Novos comandos `zs session list` (lista perfis com usuário/email, marcando o ativo e a origem da seleção) e `zs session use <perfil>`. `zs login`/`zs logout` aceitam `--profile`; `zs whoami` passa a exibir o perfil ativo e sua origem. Ao rodar um comando com um perfil sem sessão, o CLI autentica na hora (via `ZS_ACCESS_TOKEN`/`ZS_REFRESH_TOKEN` em CI, ou prompt interativo de login com 2FA); sem TTY, falha com erro claro (`Profile "X" has no session. Run "zs login --profile X" first.`).

### Alterado
- A sessão que vivia em `~/.config/zsc/config.json` migra transparentemente para o perfil `default` (`sessions/default.json`) na primeira execução, sem perder o login atual. O `config.json` passa a guardar apenas configurações globais (`backendUrl`, `lastUpdateCheck`, `activeProfile`).

### Corrigido
- Migração da sessão legada não perde mais os tokens quando dois processos `zs` rodam ao mesmo tempo na primeira execução após o upgrade: as escritas de configuração passam a ser atômicas (arquivo temporário + rename), eliminando leituras de arquivo parcialmente escrito que faziam um processo sobrescrever a sessão migrada pelo outro.

### Seguranca
- O `activeProfile` gravado no `config.json` passa por a mesma validação de nome de perfil das demais fontes (`--profile`, `ZS_PROFILE`, `zs.toml`): um valor com `..` ou separadores de caminho deixava a resolução de sessão ler/gravar arquivos fora de `~/.config/zsc/sessions/`. Valor inválido agora falha com erro claro orientando a correção (`zs session use default`).
- Arquivos de sessão pré-existentes com permissão aberta (ex.: 0644) voltam para 0600 na próxima escrita, e os diretórios `~/.config/zsc` e `~/.config/zsc/sessions` são criados/ajustados para 0700.
- Nomes de perfil com mais de 64 caracteres são rejeitados na validação, em vez de explodir com um erro cru de `ENAMETOOLONG` no meio do login.

## [0.12.0] - 2026-08-05

### Adicionado
- Replicação multi-node de Managed Databases (Fase 2): `zs db create` ganha a flag `--replicas <0|1|2>`, que define quantas réplicas de leitura em outros nodes o banco terá (failover automático; `0` = single-node, sem HA). Sem a flag o CLI não envia o campo e vale o default do backend (1 réplica). Valores fora de 0-2 são rejeitados com erro claro.
- `zs db list` passa a exibir a coluna `Replicas`, com o resumo das réplicas de leitura vivas (ex.: `1 streaming`, `2 syncing`, `1 failed`, `0` para single-node); réplica com falha domina o resumo para se destacar na tabela.
- `zs db create` imprime o resumo de réplicas logo após a criação, e `zs db connection` menciona a `DATABASE_READ_URL` quando o banco tem réplica streaming: apps atachadas via `database:` no `zs.yaml` recebem a variável apontando para a réplica quando uma divide o node da app (senão ela aponta para o primário).

## [0.11.0] - 2026-08-04

### Adicionado
- Managed Databases (PostgreSQL/MySQL, Fase 2): novo grupo de comandos `zs db` para developers. `zs db create --engine <postgres|mysql> --name <nome>` provisiona um banco gerenciado pela plataforma e orienta o attach; `zs db list` mostra tabela com nome, engine, status, node e último dump; `zs db connection <nome-ou-id>` imprime a connection string (DATABASE_URL) com aviso de segredo; `zs db delete <nome-ou-id>` (destrutivo: dump final + teardown) e `zs db restore <nome-ou-id>` (sobrescreve os dados atuais pelo último dump) pedem confirmação interativa, pulável com `--yes`. Os comandos que recebem alvo aceitam nome exato ou prefixo único de id, no padrão do `zs account switch`, com erro claro em ambiguidade ou inexistência.
- O `zs.yaml` aceita o campo app-level `database: <nome-do-banco>`: no `zs deploy` o CLI resolve o nome para `databaseId` via `myDatabases` e o envia no input de `deployApplication`, atachando a app ao banco (colocation no node do banco e `DATABASE_URL` injetada pelo backend). Nome inexistente ou ambíguo falha o deploy com erro claro; sem o campo no manifesto o CLI não envia `databaseId`, preservando o attach persistido no backend.

## [0.10.0] - 2026-08-03

### Adicionado
- O `zs.yaml` aceita `envFile` por serviço (string ou lista, inspirado no docker-compose), apontando para arquivo(s) `.env` carregados durante o `zs deploy`. O parse segue o formato clássico: linhas `KEY=VALUE`, ignora linhas vazias e comentários (`#`), remove aspas simples/duplas ao redor do valor e não faz expansão de variáveis nem suporta `export ` (linhas fora do formato são ignoradas com warning). Caminhos relativos resolvem a partir do diretório do `zs.yaml`, não do diretório atual. Precedência: os envFiles são aplicados na ordem da lista (o último sobrescreve o anterior) e as entradas de `env` do `zs.yaml` sobrescrevem as do envFile; o backend recebe o env já mesclado em `createApplication`/`updateApplication`. Arquivo ausente emite um warning claro por arquivo (`zs.yaml: envFile '<arquivo>' not found for service '<serviço>'; skipping`) e o deploy continua normalmente, sem falhar.

## [0.9.1] - 2026-07-31

### Corrigido
- `zs deploy` não declara mais sucesso em re-deploy com falha: no modelo de instância estável a instância permanece RUNNING mesmo quando o novo deploy falha (ex.: imagem inválida), e o CLI só observava o status da instância. Agora o CLI acompanha o registro de deployment mais recente da aplicação: FAILED exibe a mensagem de erro do deploy, ROLLED_BACK informa que a imagem anterior foi restaurada e SUCCESS confirma o sucesso. Enquanto o deployment está PENDING o CLI continua aguardando, mesmo com a instância RUNNING. As mensagens de falha e de timeout passam a sugerir `zs deployments <app>` e `zs logs <instance-id>`.

## [0.9.0] - 2026-07-31

### Adicionado
- `zs deployments <app>`: histórico de deploys de uma aplicação (últimos 20), em tabela com status colorido (SUCCESS/FAILED/ROLLED_BACK/PENDING), imagem encurtada (prefixo de registry removido quando longa), duração (createdAt→finishedAt, `—` quando pendente), data de criação e erro truncado em 60 caracteres.

### Alterado
- `zs list` passa a exibir uma única linha por aplicação, seguindo o modelo de instância estável: se instâncias mortas históricas (STOPPED/ERROR/FAILED) ainda vierem do backend, o CLI mostra a instância viva mais recente; se todas estiverem mortas, mostra a mais recente (app parado continua visível).

## [0.8.0] - 2026-07-31

### Adicionado
- O `zs.yaml` aceita `command` por serviço (lista de strings), que sobrescreve o CMD da imagem: permite rodar processos alternativos da mesma imagem, como um worker (`command: [yarn, worker:prod]` no Twenty). O valor é validado no parse (rejeita string solta ou itens não-string com erro claro) e repassado ao backend em `createApplication`/`updateApplication`.
- Novo comando `zs restart <instance-id>`: reinicia uma instância de aplicação em execução via mutation `restartApplication`, exigindo role `developer` ou `admin` e exibindo o status da instância ao final, no mesmo formato do `zs stop`.

## [0.7.0] - 2026-07-31

### Corrigido
- `zs deploy` com `zs.yaml` não ignora mais mudanças na composição: antes, ao reutilizar um app existente pelo nome, o re-deploy subia com os `services` antigos salvos no backend. Agora o CLI chama `updateApplication` com os `services` do manifesto atual antes de disparar o deploy, então alterações de imagem, env, ports, volumes e `dependsOn` no `zs.yaml` passam a valer no re-deploy. O `config` do app não é tocado no update, preservando ajustes feitos pelo portal.

## [0.6.0] - 2026-07-30

### Adicionado
- `zs login` suporta contas com 2FA (TOTP): nova flag `--otp <code>` para login não interativo; sem ela, o CLI pede `2FA code:` quando o backend exige o código e permite até 3 tentativas em caso de código inválido antes de falhar.
- Códigos de recuperação (formato `xxxx-xxxx`) são aceitos no lugar do TOTP, tanto na flag `--otp` quanto no prompt interativo.
- `zs login --api-key`: autenticação por API key do portal (formato `zsk_...`), para CI/CD e automação. A chave é lida por prompt oculto ou por stdin com `--token-stdin`, validada via `me` e persistida sem refresh token (`authType: apikey`). Chaves sem o prefixo `zsk_` são rejeitadas antes de chamar o backend.
- Em sessão de API key, erro de autenticação não tenta refresh nem limpa a sessão silenciosamente: o CLI informa que a chave está inválida/expirada/revogada e orienta gerar uma nova no portal, saindo com código não-zero. Comportamento JWT inalterado.
- `zs whoami` indica sessões de API key com o sufixo `(api key)`.
- Suporte a teams: novo comando `zs account` (`list`, `switch <id-ou-username>` e bare) para agir como uma conta de time. `list` marca a conta ativa; `switch` aceita username exato ou prefixo único de id, reemite os tokens da sessão no contexto da conta alvo e persiste `activeAccountId`. Troca de conta não está disponível em sessões de API key (falha cedo com mensagem clara).
- `zs whoami` e `zs account` exibem a linha da conta ativa (`Account: own` ou `Account: @time (team role: member)`).
- Todo login novo (senha, token ou API key) limpa o `activeAccountId`: sessões novas sempre começam na conta própria; `zs logout` e a limpeza de sessão também removem o campo.

## [0.5.0] - 2026-07-27

### Adicionado
- Suporte a múltiplas roles por usuário: o CLI passa a pedir `roles` (conjunto de papéis) nas operações `login`, `refreshToken` e `me`, além da role ativa (`role`), e persiste ambas na sessão local (`~/.config/zsc/config.json`).
- `zs whoami` exibe todas as roles do usuário, com a role ativa destacada em verde.
- Nota de release: como as queries GraphQL passam a pedir `roles` incondicionalmente, esta versão do CLI só pode ser publicada depois que o backend com suporte a `roles` estiver em produção; contra um backend antigo as queries de auth falham por erro de validação.

### Alterado
- A verificação de permissão dos comandos (`requireRole`) agora aceita qualquer role do conjunto do usuário: um usuário provider+developer roda `zs deploy` e `zs node list` na mesma sessão, sem trocar de papel. Sessões criadas antes desta versão (sem `roles` salvo) continuam funcionando pelo fallback para a role única.
- `zs logout` e a limpeza de sessão também removem as `roles` persistidas.

## [0.4.0] - 2026-07-17

### Adicionado
- `zs node configure <id>` permite ao provedor definir limites de recursos compartilhados do node (`--vcpu`, `--memory-mb`, `--storage-mb`) ou removê-los com `--clear` (ZSC-192).
- `zs node list` e `zs node status` passam a exibir os limites de recursos configurados em cada node.
- `zs deploy` aceita preferência geográfica de node: flags `--country` (código ISO 3166-1 alpha-2, ex. `BR`) e `--region` (ex. `RS`), ou a seção `placement:` no `zs.yaml` com os campos `country` e `region` (ZSC-194).
- A preferência é suave: quando não há node na região pedida, o deploy cai para qualquer node elegível. No modo `zs.yaml`, as flags sobrescrevem o `placement:` do manifesto campo a campo.
- Deploy bem-sucedido exibe a preferência enviada (`Placement: BR/RS (preferred)`) quando definida.

## [0.3.5] - 2026-07-16

### Adicionado
- `zs upgrade` solicita elevação automática com `sudo` quando o binário instalado não pode ser sobrescrito por falta de permissão, evitando que o usuário precise executar o comando manualmente como root.

### Alterado
- `install.sh` detecta permissão de escrita no diretório de destino e usa `sudo` apenas quando necessário; mensagens de erro agora indicam a pasta específica e a causa quando não é possível instalar.

## [0.3.4] - 2026-07-15

### Alterado
- Mensagens de erro de deploy propagadas pelo backend (incluindo incompatibilidade de arquitetura da imagem com nodes disponíveis) são exibidas integralmente no terminal.

## [0.3.3] - 2026-07-15

### Corrigido
- `zs deploy` agora mapeia corretamente os requisitos de IA do manifesto (`ai.gpu`, `ai.llm`, etc.) para os campos esperados pelo backend (`requiresGpu`, `requiresLlm`, etc.), permitindo deploys em nodes AI-enabled.

## [0.3.2] - 2026-07-15

### Alterado
- `MY_APPLICATIONS_QUERY`, `DEPLOY_APPLICATION_MUTATION` e `APPLICATION_INSTANCE_QUERY` passam a trazer `publicUrl`/`address` da aplicação.
- `zs deploy` exibe o endereço público estável da aplicação ao final de deploys bem-sucedidos.
- `zs list` exibe o endereço da aplicação quando disponível, mantendo o fallback para o endereço da instância.

## [0.3.1] - 2026-07-15

### Adicionado
- `zs deploy <image>` usa o nome do `app` definido no `zs.yaml` quando ele existe no diretório (a opção `--name` continua tendo prioridade).
- `zs deploy` (modo manifesto) reutiliza a aplicação existente pelo nome do `zs.yaml`, evitando criar apps duplicados a cada deploy.
- Testes unitários para `DeployManifestUseCase` cobrindo criação, reutilização por nome e encaminhamento de requisitos de IA.
- Suporte à seção `ai` no `zs.yaml` (`gpu`, `llm`, `video`, `audio`, `image`), validada por `parseManifest` e encaminhada para o backend no input de `deployApplication`.
- Testes unitários para parsing e validação dos requisitos de IA no manifesto.
- Criação do arquivo `CHANGELOG.md` para rastreamento de mudanças.
