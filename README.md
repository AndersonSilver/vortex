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

## Estúdio 3D

Ferramenta do admin para gerar arquivo de impressão (`.3mf`), em `/estudio` (menu Estúdio 3D).
São duas telas:

- **Bancada**: a peça em 3D e os ajustes de impressão em milímetros (moldura, desenho, fios,
  base, cores). O botão Baixar .3mf entrega a peça deitada de frente para cima, com uma parte
  por cor, e a base ao lado.
- **Editor de desenho** (botão "Criar seu design"): mesa 2D de 180 × 180 mm com texto, formas,
  ícones, SVG importado, camadas, borda do desenho, aviso de linha fina e modelos prontos.
  "Usar no modelo" devolve o desenho para a bancada.

Hoje há um modelo de peça, a moldura com fios e base. O código fica em `apps/web/src/studio`:
`geometry.ts` (polígonos), `design.ts` (o desenho), `string-art.ts` (o modelo, em fatias com
altura), `mesh.ts` (malha da prévia e do arquivo). O projeto em andamento e os modelos salvos
ficam no navegador (localStorage), não no banco.

Para conferir um arquivo sem abrir a tela do fatiador:

```bash
flatpak run --filesystem="$PWD" com.bambulab.BambuStudio --info "$PWD/arquivo.3mf"
```

## Deploy

Push na `main` dispara o workflow `Deploy`: copia o projeto para o servidor, constrói as imagens,
roda as migrations e só então troca os containers. Não há passo manual para os personalizados:
as tabelas e os dados iniciais entram pela migration, e as fontes vão dentro da imagem do site.

Em servidor novo, o `.env.production` precisa existir na pasta do projeto antes do primeiro deploy
(modelo em `.env.example`).
