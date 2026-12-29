# Vórtex 3D

Loja de impressão 3D: site (`apps/web`), API (`apps/api`) e tipos em comum (`packages/shared`).

## Rodar no computador

Na raiz do projeto, uma vez:

```bash
pnpm install
docker compose up -d postgres minio
pnpm --filter @vortex/shared build
```

Postgres sobe na 5433 e o MinIO na 9010. Depois, a API (porta 3333) num terminal:

```bash
set -a && source .env && set +a
cd apps/api
DATABASE_URL="postgres://$POSTGRES_USER:$POSTGRES_PASSWORD@localhost:5433/$POSTGRES_DB" TZ=UTC pnpm dev
```

E o site (porta 5173) em outro:

```bash
cd apps/web
pnpm dev
```

A API lê as variáveis do ambiente, não do `.env` da raiz; por isso o `source .env` antes. O
`DATABASE_URL` vai montado na linha de comando para apontar sempre para o Postgres local, seja
qual for o valor gravado no `.env`. A API aplica as migrations sozinha ao subir. Para criar o
usuário admin: `pnpm seed`, com as mesmas variáveis.

## Personalizados

Produtos que o cliente personaliza com texto, fonte, cor e tamanho, vê em 3D e encomenda pelo
WhatsApp.

- Vitrine: `/personalizados`. Personalizador: `/personalizados/<slug>`.
- Cadastro, sem mexer em código: `/admin/personalizados` (abas Produtos, Fontes e Cores).
- Encomendas recebidas: `/admin/encomendas`. O código (`P-0042`) vem na mensagem do cliente.
- Número do WhatsApp: `/admin/configuracoes`, campo "WhatsApp das encomendas".

A migration `Personalization` já cria 12 fontes, 10 cores e 6 produtos. Os preços que vêm nela
são ponto de partida: ajuste no admin.

Cada produto escolhe um modelo de prévia 3D (texto solto, texto sobre base, topo de bolo,
chaveiro, placa, caixinha). Os modelos ficam em `apps/web/src/components/personalizer/engine.ts`;
produto novo usa um dos que existem, e só um formato de peça novo pede código.

Fonte nova: envie o TTF ou OTF na aba Fontes. O arquivo vai para o MinIO e serve tanto a prévia
3D quanto a lista de fontes.

## Deploy

Push na `main` dispara o workflow `Deploy`: copia o projeto para o servidor, constrói as imagens,
roda as migrations e só então troca os containers. Não há passo manual para os personalizados:
as tabelas e os dados iniciais entram pela migration, e as fontes vão dentro da imagem do site.

Em servidor novo, o `.env.production` precisa existir na pasta do projeto antes do primeiro deploy
(modelo em `.env.example`).
