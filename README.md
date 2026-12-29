# Vórtex 3D

Loja de impressão 3D: site (`apps/web`), API (`apps/api`) e tipos em comum (`packages/shared`).

## Rodar no computador

```bash
pnpm install
docker compose up -d postgres minio        # Postgres na 5433, MinIO na 9010
pnpm --filter @vortex/shared build

# API (porta 3333). Ela aplica as migrations sozinha ao subir.
cd apps/api
DATABASE_URL=postgres://vortex:<POSTGRES_PASSWORD do .env>@localhost:5433/vortex TZ=UTC pnpm dev

# Site (porta 5173), em outro terminal
cd apps/web
pnpm dev
```

A API lê as variáveis do ambiente, não do `.env` da raiz. Passe o `DATABASE_URL` na linha de
comando (como acima) ou exporte o `.env` antes. Para criar o usuário admin: `pnpm seed`.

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
