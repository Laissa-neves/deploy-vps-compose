# Deploy em VPS com Docker Compose

Modelo de deploy de uma aplicação Node.js em uma VPS: API, rotinas agendadas, PostgreSQL e proxy com HTTPS, tudo em Docker Compose e publicado por GitHub Actions.

Montei este repositório como base para subir projetos em uma VPS sem depender de plataforma gerenciada. A aplicação de exemplo é pequena de propósito: registra eventos e consolida os totais por dia. O foco está na infraestrutura em volta dela.

## Arquitetura

```
Internet
   |
 Caddy (80/443, HTTPS automático)
   |
  API (Express) ------+
                      |
 Scheduler (cron) ----+---- PostgreSQL (volume)
                      |
 Migrate (roda e sai)-+
```

- **caddy**: proxy reverso. Emite e renova o certificado do domínio sozinho.
- **api**: API em Express. Só sobe depois que as migrations terminam.
- **scheduler**: processo separado para as rotinas agendadas. Reiniciar a API não interrompe uma rotina, e uma rotina pesada não segura as requisições.
- **migrate**: aplica as migrations pendentes a cada deploy e encerra.
- **db**: PostgreSQL com volume. Não tem porta aberta para fora.

API, scheduler e migrate usam a mesma imagem, com comandos diferentes.

## Stack

Node.js, TypeScript, Express, PostgreSQL, node-cron, Docker Compose, Caddy, GitHub Actions, GHCR e Vitest.

## Como rodar local

Com Docker:

```bash
cp .env.example .env
docker compose up --build
```

A API responde em `https://localhost` (o Caddy usa um certificado local) e os endpoints são:

| Método | Rota | O que faz |
|---|---|---|
| `GET` | `/health` | Confere se a API alcança o banco |
| `POST` | `/events` | Registra um evento, por exemplo `{"type":"pedido.criado"}` |
| `GET` | `/summaries` | Totais por dia, calculados pela rotina agendada |
| `GET` | `/jobs` | Últimas execuções das rotinas |

Sem Docker, com um PostgreSQL já rodando e a `DATABASE_URL` no `.env`:

```bash
npm install
npm run migrate
npm run dev        # API
npm run scheduler  # rotinas, em outro terminal
```

### Postman

A coleção em `postman/deploy-vps-compose.postman_collection.json` traz as quatro rotas. A variável `baseUrl` vem como `https://localhost`; com o certificado local do Caddy, desligue a verificação de SSL nas configurações do Postman. Rodando sem Docker, troque para `http://localhost:3000`.

## Migrations

Os arquivos em `migrations/` rodam em ordem alfabética, cada um dentro de uma transação. O que já foi aplicado fica na tabela `schema_migrations`, com o hash do arquivo.

A pasta só recebe arquivos novos. Se uma migration aplicada for editada, o deploy para com erro, e a correção deve entrar em um arquivo seguinte.

## Rotinas agendadas

O `scheduler` roda a consolidação no intervalo definido em `SUMMARY_CRON`. Cada execução fica registrada em `job_runs`, com sucesso ou erro, e pode ser consultada em `/jobs`. A consolidação recalcula hoje e ontem, então rodar duas vezes não duplica nada.

## Preparando a VPS

Em uma VPS Ubuntu nova, como root:

```bash
scp scripts/setup-vps.sh root@IP_DA_VPS:
ssh root@IP_DA_VPS bash setup-vps.sh
```

O script instala o Docker, cria o usuário `deploy` (acesso só por chave SSH), cria a pasta `/opt/app` e liga o firewall deixando abertas apenas as portas 22, 80 e 443.

Depois, crie o arquivo `/opt/app/.env` na VPS:

```bash
DOMAIN=app.seudominio.com.br
POSTGRES_PASSWORD=uma-senha-forte
```

O domínio precisa apontar para o IP da VPS antes do primeiro deploy, para o Caddy conseguir emitir o certificado.

Sem domínio próprio, dá para usar um gratuito: um subdomínio do [DuckDNS](https://www.duckdns.org) apontado para o IP, ou um endereço do [sslip.io](https://sslip.io), que já resolve para o IP escrito nele (por exemplo `app.203-0-113-10.sslip.io`).

### Acesso à imagem

A imagem publicada no GHCR nasce privada. Durante o deploy, o workflow faz o login na VPS com o token temporário da própria execução, baixa a imagem e encerra a sessão, então não é preciso configurar nada.

Para baixar a imagem na mão, fora do deploy, crie no GitHub um token clássico só com o escopo `read:packages` e, na VPS, como usuário `deploy`:

```bash
echo SEU_TOKEN | docker login ghcr.io -u SEU_USUARIO --password-stdin
```

A outra opção é tornar o pacote público na página dele no GitHub.

## Deploy

O workflow `Deploy` roda ao criar uma tag `v*` ou manualmente pela aba Actions. Ele:

1. constrói a imagem e publica no GHCR, com o hash do commit como tag;
2. envia o `docker-compose.yml` e o `Caddyfile` para `/opt/app`;
3. na VPS, baixa a imagem nova e roda `docker compose up -d`;
4. confere o `/health` da API.

Secrets necessários no repositório (Settings > Secrets and variables > Actions):

| Secret | Valor |
|---|---|
| `VPS_HOST` | IP ou domínio da VPS |
| `VPS_USER` | `deploy` |
| `VPS_SSH_KEY` | chave privada cuja pública está no `authorized_keys` do usuário |

Para voltar uma versão, basta rodar o workflow a partir de uma tag anterior.

## Testes

```bash
npm test
```

Os testes usam o PGlite, um PostgreSQL que roda em memória, então exercitam o SQL de verdade (migrations, `ON CONFLICT`, transações) sem precisar de Docker. O CI também constrói a imagem e valida o arquivo do Compose.

## Decisões e limites

- **Uma VPS só.** Durante o deploy há alguns segundos de indisponibilidade enquanto o container da API é trocado. Para zero downtime seria preciso duas instâncias atrás do proxy.
- **Banco na mesma máquina.** Simples e barato, mas o backup não está incluído. Em produção, o mínimo é um `pg_dump` agendado para fora da VPS.
- **Um scheduler.** Se o serviço for escalado para mais de uma réplica, a rotina roda em duplicidade. Nesse caso é preciso uma trava no banco (`pg_advisory_lock`).
- **Migrations sem rollback.** Só há o caminho para frente. Desfazer uma mudança significa escrever uma migration nova.
- **Segredos em `.env` na VPS.** Suficiente para um projeto pequeno. Com mais gente e mais ambientes, vale um cofre de segredos.
