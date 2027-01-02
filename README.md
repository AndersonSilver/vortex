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

## Painel próprio

O admin libera em `/admin/acessos` um painel em `/painel` para quem já tem conta no site. A pessoa
cuida do estoque, da produção, das despesas e da precificação dela; pedidos, clientes e o resto da
loja não existem ali.

- O isolamento é do Postgres (RLS), não de filtro no código. As tabelas de gestão têm `owner_id`
  (nulo é da loja) e a API roda como o papel `vortex_app`, com o dono em `app.owner`. Ver
  `apps/api/src/config/data-scope.ts` e a migration `OwnPanels`.
- **Tabela nova** precisa de `GRANT` para `vortex_app`, RLS e política. Sem isso a API recebe
  `permission denied`, de propósito.
- Código que usa o banco fora de uma requisição (script, tarefa) precisa de `runInScope`.
- Ao restaurar um backup em outro servidor, crie antes o papel: `CREATE ROLE vortex_app NOLOGIN;`.
- Prova de isolamento, num banco descartável com `test` no nome (o conteúdo é apagado):
  `TEST_DATABASE_URL=postgres://vortex:vortex@localhost:5433/vortex_test pnpm --filter @vortex/api test`

## Estúdio 3D

Ferramenta para personalizar um modelo e baixar o arquivo de impressão (`.3mf`). Aberta a todos,
sem login; só o cadastro em `/admin/personalizados` exige admin.

- `/`: entrada do site. A pessoa escreve um nome e a peça se imprime em 3D na hora
  (`pages/home`); o botão abre a bancada com esse desenho. As peças prontas ficam em `/catalogo`, que abre só por link direto: nada no site aponta para lá e a página pede `noindex`.
- `/personalizados`: lista de modelos. Cada um abre a bancada.
- `/personalizados/<slug>`: a **bancada**, com a peça em 3D e os ajustes de impressão em
  milímetros. O botão Baixar .3mf entrega um projeto do Bambu Studio: cada objeto deitado, de
  frente para cima, distribuído nas placas, com um filamento por cor e a impressora da mesa
  escolhida (180 mm, A1 mini; 256 mm, A1). Abre sem perguntar cor nem filamento.
- Botão "Criar seu design": o **editor**, uma mesa 2D (180 ou 256 mm) com texto (reto ou em arco), imagem (PNG,
  JPG ou SVG), QR code, ícones, formas, balde, régua, camadas, borda do desenho, aviso de linha
  fina e modelos prontos. "Usar no modelo" devolve o desenho para a bancada.
  Na letra grande e no letreiro recortado, a faixa "Corte da base" apara a peça embaixo para ela
  ficar em pé: arraste na mesa ou use o ajuste em milímetros. A bancada avisa quando a letra
  grande encosta pouco na mesa ou tende a tombar.
- `/colecoes` e `/colecoes/<slug>`: conjuntos prontos (`studio/ready.ts`), baixados de uma vez.
- `/oficina`: 14 ferramentas grátis, sem conta, em quatro grupos (a lista fica em
  `studio/workshop/list.ts`): imagem para SVG, QR code, logo em peça 3D, foto que acende, folhas de
  caderno em PDF, organizador de gaveta (Gridfinity), raio-x do arquivo (.3mf ou STL), cortar peça
  grande com pinos, arquivos de teste da impressora, quanto cobrar, quanto resta no rolo e etiqueta
  de rolo. Peso e tempo são estimativas (`studio/estimate.ts`); as taxas de venda são digitadas
  pela pessoa. O raio-x lê do .3mf as cores pintadas, as placas e os ajustes (`mesh-3mf.ts` e
  `recipe.ts`, em `studio/workshop`) e calcula peso, tempo, purga e torre de limpeza por filamento
  (`mesh-print.ts`). Os coeficientes saíram da comparação com placas fatiadas no Bambu Studio: em
  peças acima de 10 g, o peso fica em média a 5% do dele, e o tempo, a 12%.
  Pintar peça dá cor a um STL ou a um .3mf (área até a quina, pincel e faixa de altura) e grava no
  mesmo formato de pintura do Bambu Studio (`paint-tree.ts`). Separar por cor transforma a peça
  pintada em partes de uma cor só, com folga e pino, uma cor por placa: `color-grid.ts` acha as
  manchas, `color-plan.ts` descasca a peça em camadas (sai primeiro o que está por cima, cada parte
  reta e de fundo plano), e `color-cut.ts` corta a malha com o
  `manifold-3d` (Apache-2.0), que só é baixado nessa hora. Malha com furo não separa.
  A divisão é automática ou à mão: em "Eu escolho", só sai a mancha em que a pessoa clicar. Cortar
  peça grande leva a pintura para os pedaços (`cut-colors.ts`).
- `/estante`: o que a conta já baixou. Guarda o desenho, não o arquivo, que é gerado de novo.
- `/admin/personalizados`: cadastro dos modelos, das fontes e das cores.

São 250 tipos de peça (os dois de teste só na Oficina), em sete seções (`FAMILIES`, em `studio/catalog.ts`), cada uma com os seus
grupos. Apontar o mouse para um card troca a imagem pela peça em 3D (`studio/turntable.ts`). Em quase todos,
"Vários nomes de uma vez" gera até 20 peças em cada arquivo. O código fica em `apps/web/src/studio`:

`/volta-as-aulas` é o catálogo da época: os dois kits de escola, os modelos do grupo `escola` e as coleções do mesmo
assunto. O kit da turma recebe uma lista de até 40 nomes e entrega um `.zip` com um arquivo por modelo.

`/clube` é a coleção do mês: um kit novo por mês, feito para a próxima data, que só quem assina baixa. As edições ficam
em `packages/shared/src/club.ts`. Edição nova: uma linha lá, o modelo no cadastro (por migração) e a cena larga em
`assets/clube/<slug>.webp`. Antes do dia 1º do mês dela o modelo não aparece na lista, mas a página dele já abre para
montar. As anteriores continuam abertas enquanto a pessoa assina. Com a cobrança desligada, a coleção é de todos.

O primeiro arquivo da conta é grátis, uma vez só e só no que custa 1 crédito: kit da turma, lista de nomes, Estúdio IA e
coleção do mês fechada ficam de fora. Quem já gastou crédito não recebe. A regra está em `settle`, no `studio.service.ts`.

A página inicial mostra quanto sobra vendendo a peça da demonstração (`pages/home/Profit.tsx`). A conta é a mesma de
"Quanto cobrar", com o peso, o tempo e o preço de exemplo de cada peça em `pages/home/kinds.ts`.

- `geometry.ts`: polígonos em mm e as operações entre eles (clipper-lib).
- `design.ts`: o desenho que o editor produz. `trace.ts`: separa PNG/JPG em cores chapadas e
  contorna cada uma; `ImportImageDialog.tsx` é a tela onde isso é ajustado.
- `models.ts` e os `models-*.ts` (`tools`, `goods`, `keychains`, `xmas`, `more`, `letters`, `screw`, `gifts`, `craft`, `mug`, `giftbox`): os tipos de peça;
  `model-kit.ts`, o que eles têm em comum. Cada um devolve fatias (uma região e o intervalo de altura).
  Fatia tem cor "a" ou "b" (as duas da bancada) ou uma cor fixa, vinda de imagem importada.
- `packages/shared/src/qr-content.ts`: o conteúdo do QR code de Pix, Wi-Fi e WhatsApp, com testes.
- `DesignEditor.tsx`: o editor, dono da aparência (estilos, estampa, cores, posição do nome).
  `StudioPage.tsx`: a bancada, só com as medidas de impressão e as cores.
- `FontPicker.tsx`: a janela "Escolha uma fonte" (prévia, busca, categorias e favoritas).
  `font-library.ts`: as 256 fontes livres que vão com o site, em `public/fonts/biblioteca`.
  Fonte enviada em Personalizados > Fontes aparece na seção "Enviadas por você".
- `patterns.ts`: as estampas. `looks.ts`: os estilos prontos (cores, estampa e fonte) e o estilo com
  que cada modelo abre.
- `apps/web/src/lib/bambu-project.ts`: impressora, filamentos, placas e torre de limpeza do projeto.
- `catalog.ts`: os grupos da lista de modelos e em quais cada tipo de peça aparece.
- `apps/web/src/assets/capas`: a imagem de cada modelo na lista, feita no Blender com a própria peça. Como refazer: `tools/capas`.
- `mesh.ts`: fatias em malha, para a prévia e para o arquivo.
- `figures.ts`: as figuras para colorir, desenhadas em partes de trás para a frente. As linhas saem na hora, na
  largura pedida em mm. No editor ficam no botão Figuras; fora dos modelos de colorir entram cheias, com as linhas vazadas.
- `models-schoolset.ts`: o kit escolar com nome, várias peças num arquivo só. O desenho guarda os dois nomes, a inicial e
  as duas figuras; os campos `picks` (várias opções ligadas, com item próprio) e `text` escolhem peças, matérias e telefone.
  `redraw` no modelo passa para o desenho o que mudou na bancada, e `keepsFonts` diz quais textos não trocam de fonte com o estilo.
- `models-easter.ts`, `models-mother.ts` e `models-couple.ts`: os kits da coleção do mês. `set-parts.ts`: o que os kits de várias peças têm em comum.
- `models-coloring.ts`: jogos de figuras soltas, tabuleiro, quebra-cabeça, mandala, nome e cenas para pintar.
- `models-overlap.ts`: o chaveiro com sobreposição e o carimbo circular de imagem.
- `mug.ts`: a superfície da caneca. `models-giftbox.ts`: a caixa onde ela vai, com tampa de dobradiça.
  Fatia com `hole` vira parte negativa no arquivo: é assim que os conectores (pinos na base e no aro, furos
  no corpo) ficam abertos. `print` num objeto leva ajustes só dele, como a camada de 0,28 mm do corpo da caixa.
- `vases.ts`: os 27 vasos, cada um escrito como função de distância (`field.ts`). `sculpt.ts` tira a malha fina,
  com quina viva; `relief.ts` põe o nome por cima. A conta leva alguns segundos: `sculptor.ts` divide a peça em
  andares e manda para os Web Workers (`vase-worker.ts`), com um esboço na tela até ficar pronta. No computador, a
  malha da tela e a do arquivo são a mesma; no celular, a da tela é mais leve e a do arquivo segue inteira.
- O traço fino vem do `fine` de cada modelo (`meshOf`, em `models-garment.ts`): o `sculpt.ts` divide de novo só os
  triângulos perto de costura, zíper e canelado, e alivia o resto. No fim ele solta paredes que dividem uma aresta
  (`untie` e `pry`), para a malha sair fechada. Mais `fine` é mais bonito e mais lento.
- `Sculpting.tsx`: a tela de espera da escultura. As cinco etapas, a porcentagem e os triângulos vêm do andamento
  real (`sculptProgress`, no `sculptor.ts`).
- `forms.ts`: as peças esculpidas que mudam com as medidas da bancada (cofrinho, comedouro, base do suporte de
  celular), no mesmo esquema dos vasos. `carved.ts` as transforma em fatias e cola nome e placa na superfície.
- `forms-garment.ts` e `forms-barrel.ts`: as canecas de roupa e a de barril, com o pano do `cloth.ts` (dobra, prega, malha
  canelada, manga). `fabrics.ts` traz os tecidos, no tamanho de um pano de verdade, e
  `models-garment.ts`, as opções de cada uma. O desenho dá a volta na peça pelo `Bend`, no `relief.ts`.
- `apart.ts`: a economia de filamento das canecas e do porta-lata, ligada de fábrica. O corpo só troca de cor por
  altura, em camadas inteiras; nome, escudo, botões, gravata e placa saem deitados numa etiqueta de 1,2 mm, que se cola num
  encaixe da parede; manga de outra cor sai à parte. `print.core` escolhe o miolo (`light` ou `firm`) e `print.bare` dispensa
  a torre de limpeza; os dois são gravados pelo `maker/write-3mf.ts`. "Tudo numa impressão" volta ao jeito sem cola.
- `models-litho.ts`, `litho.ts` e `photo.ts`: a litofania. A foto vira relevo no navegador; ao baixar, o
  relevo vai para o servidor gerar o arquivo, e só fica guardado para quem tem conta.
- `models-teams.ts`: porta-copo e abridor de time. `samples.ts`: os modelos prontos do editor para nome em faixa.
- `crests.ts` e `TeamPicker.tsx`: os times da caneca, da caixa, do porta-copo e do abridor. `crests-clubs.json` tem o escudo dos 20
  clubes em contornos, usado com a licença que o dono do site informou ter; os temas usam um genérico.
  Imagem enviada (Ctrl+V, um arquivo ou vários com o nome do time) troca o escudo e fica no navegador (IndexedDB).

Tipo de peça novo é uma entrada em `models.ts`, um valor em `PREVIEW_TEMPLATES` e os grupos em `catalog.ts`. O projeto em
andamento de cada modelo e os desenhos salvos ficam no navegador (localStorage), não no banco.

A migration `Personalization` cria 12 fontes, 10 cores e 6 modelos; a `StringArtProduct`, o da
moldura com fios; a `StudioCatalog` e a
`StudioCatalogTwo`, mais 21; a `StudioCatalogThree`, os 39 de chaveiros, Natal, festa e placas; a
`StudioCatalogFour`, os 50 de letras, peças de rosca, presentes e artesanato; a `StudioGifts`, os 6 de foto, time,
pet, celular e cofrinho. Fonte nova: envie o TTF ou OTF na aba Fontes do cadastro.

As tabelas ainda têm colunas de quando os produtos eram encomendados pelo site (tamanhos,
preços, `personalized_orders`, `store_settings.whatsapp_number`). O estúdio não usa nenhuma.

Para conferir um arquivo sem abrir a tela do fatiador:

```bash
flatpak run --filesystem="$PWD" com.bambulab.BambuStudio --info "$PWD/arquivo.3mf"
```

### Créditos

Em **Configurações > Créditos do estúdio** (desligado de fábrica). Ligado, baixar pede login e gasta
1 crédito por arquivo, ou 3 com lista de nomes e kit. O mesmo arquivo de novo e os testes não custam.
O admin dá créditos em **Clientes** e o site vende pacotes e planos em `/planos`. Quem não tem crédito
não recebe o arquivo: ele é gerado no servidor, depois de conferido o saldo. A prévia em 3D continua no navegador.

### Estúdio IA

`/estudio-ia` transforma foto ou texto em peça com a API do Tripo. A chave fica em `TRIPO_API_KEY`, no `.env` do servidor, e nunca vai para o navegador. Sem chave, no computador de quem desenvolve, a página roda em modo de teste: todo pedido devolve o mesmo vaso (pintado, em partes ou só a imagem dele, conforme o pedido), "falhar" no texto simula uma falha e "sem saldo" simula o gerador sem saldo. Em produção, sem chave, a geração aparece como indisponível.

O crédito é reservado no pedido, cobrado quando a peça fica pronta e devolvido se ela falha, mesmo com a cobrança da loja desligada, porque cada geração custa dinheiro de verdade. Preços, teto de gasto por dia e saldo do Tripo ficam em `/admin/estudio-ia`. Fotos e malhas ficam num bucket privado (`<bucket>-privado`) e só saem para quem é dono.

"Gerar imagem" faz uma imagem de referência a partir do texto (Seedream v5, pelo Tripo). Ela fica guardada como foto da própria criação, é grátis para baixar e entra como a foto do próximo pedido, então virar peça é um clique. O Tripo só faz uma imagem por vez por conta; as outras esperam na fila. "Em partes" pede ao Tripo a peça já dividida, o que ele não faz junto com textura. O navegador separa as partes (`workshop/mesh-parts.ts`: cada malha do arquivo ou, se vier uma só, cada pedaço solto) e o `.3mf` sai com a peça montada, um filamento por cor, ou com as partes soltas, uma placa por cor.

"Pintar a peça" (`studio/ai/painting.ts`) tem pincel, balde, borracha e desfazer, com até quatro filamentos. A pintura é guardada sozinha no bucket privado (`ia/<id>/pintura-…`), pela posição de cada triângulo no arquivo, e não custa crédito. No `.3mf` cada cor vira um sólido fechado (`workshop/mesh-coat.ts`: a tinta entra 1,2 mm na peça), todos num objeto só. Se a malha não virar sólido nem com os buracos fechados, as cores vão marcadas na superfície, e a tela avisa. "Separar as cores" (`workshop/mesh-tones.ts`) acha até quatro cores na textura, no próprio navegador: a prévia é grátis, o crédito só sai ao aplicar, junto com a pintura guardada, e refazer na mesma peça não custa.

"Ajustar tamanho e posição" (`studio/ai/AiAdjust.tsx`) muda a medida em mm, vira, gira e corta a base reta, sem custo. A escolha fica neste navegador (`Look`, em `piece.ts`) e vale na conta, no `.3mf` e no download pela galeria. Quem vira e corta é `workshop/mesh-stand.ts`; a pintura acompanha o corte. Os avisos saem de `judge`, em `piece.ts`: parede com menos de um fio do bico (0,4 mm) ou de dois, apoio pequeno para a altura, tamanho da mesa, buracos na malha (fechados no arquivo) e suporte. A espessura é medida em 24 mil pontos espalhados pela superfície, uma vez por peça.

O palco é `apps/web/src/studio/ai/swarm.ts`: partículas presas por molas a uma forma, que o mouse empurra. As formas saem de `clouds.ts` (a marca, a foto da pessoa recortada do fundo no próprio navegador, a peça pronta). Sem WebGL aparece a impressão em traço, de `Layers.tsx`; com "menos movimento" ligado no sistema, a nuvem fica parada.

### Quem gera o `.3mf`

`apps/web/maker`, um módulo que a API abre numa thread (`apps/api/src/modules/studio/maker.ts`: fila, limite por
pessoa, 3 minutos por arquivo). O site manda a receita do desenho para `POST /studio/downloads` e recebe o
arquivo pronto. As peças são montadas pelo mesmo código da tela, em `apps/web/src/studio`; só o que escreve o
arquivo fica fora de `src`, para não ir junto com o site.

- `pnpm --filter @vortex/web build:maker` gera `apps/web/maker/dist/maker.mjs`. O `dev`, o `build` e o `test` da API já
  fazem isso, e o `dev` do site refaz a cada mudança nos modelos.
- As malhas dos vasos, das canecas e das outras peças esculpidas são a parte cara (moletom com 2 processadores: 32 s). Cada
  uma fica guardada em `apps/web/maker/dist/shells` (em produção, no volume `maker_shells`, que sobrevive ao deploy; até 4 GB) e
  vale para todo mundo: `.shell` é a exata, que vai no arquivo; `.view` é a da tela, menor. O nome leva a versão de
  `maker/sculpt-version.mjs`, então mudar o código que esculpe invalida sozinho o que estava guardado.
- Antes de esculpir no navegador, o site pergunta por `GET /studio/shells/:sha`. Se a malha existe, a peça abre com ela;
  se não (204), o navegador esculpe como sempre.
- Sem ninguém esperando, a API esculpe o que ainda falta (`prepareShop`, com a lista em `maker/prepare.ts`): primeiro todos
  os modelos como abrem, depois uma opção trocada por vez. Roda em produção; no local, só com `STUDIO_PREPARE=1`.
- A fila tem duas pistas: `quick`, para o que não precisa esculpir (150 lugares), e `carve`, para malha nova (uma por vez,
  12 lugares). Uma caneca pesada não segura um chaveiro. Dentro da pista rápida, quem é mais leve passa na frente, mas
  quem espera ganha vez com o tempo. O navegador acompanha o lugar dele em `GET /studio/queue/:ticket`.

## Deploy

Push na `main` dispara o workflow `Deploy`: copia o projeto para o servidor, constrói as imagens,
roda as migrations e só então troca os containers. Não há passo manual para o estúdio: as
tabelas e os dados iniciais entram pelas migrations, e as fontes vão dentro das imagens do site e da API.

Em servidor novo, o `.env.production` precisa existir na pasta do projeto antes do primeiro deploy
(modelo em `.env.example`).
