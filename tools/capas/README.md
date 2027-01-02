# Capas dos modelos

Imagens da lista do estúdio (`apps/web/src/assets/capas/<endereço-do-modelo>.webp`). Não são fotos: cada
uma é a peça do próprio estúdio, com o desenho de abertura, renderizada no Blender num cenário.

Para refazer ou criar a de um modelo novo, com a API e o site locais no ar, dentro desta pasta:

```bash
python3 baixar-cenario.py                          # plantas, madeiras e luz do Poly Haven (CC0), uma vez só
PLAYWRIGHT=/caminho/do/playwright-core node exportar.cjs 0 1
blender -b -P render.py -- endereco-do-modelo      # vários: separe por vírgula; todos: 0/1
magick out/endereco-do-modelo.png -resize 640x480^ -gravity center -extent 640x480 -quality 82 ../../apps/web/src/assets/capas/endereco-do-modelo.webp
```

`pintar.js` põe cor nas peças de colorir, só na capa, para mostrar como ficam pintadas.
`ajustes.json` guarda o que foge da regra: posição, cor do papel, tema do cenário, ângulo e as
opções do modelo ligadas só na capa (`opcoes`). O render usa a
placa de vídeo (OptiX). Uma foto real enviada no cadastro do modelo substitui a capa.

Vaso sai com ramos de eucalipto, feitos no próprio `render.py`: o exportador mede onde fica a boca de cada um.

## Peças soltas da lista de modelos

`apps/web/src/assets/soltas/<endereço-do-modelo>.webp` é o modelo sem cenário, de frente e com fundo transparente,
usado nos cards de `/personalizados`. A luz é a mesma para todos. Usa os arquivos que `exportar.cjs` deixou. Modelo com
`opcoes` em `ajustes.json` precisa exportar de novo com `SOLTA=1`, para sair sem elas:

```bash
blender -b -P render.py -- endereco-do-modelo 100 64 solta
magick soltas/endereco-do-modelo.png -trim +repage -resize '600x600>' -quality 82 ../../apps/web/src/assets/soltas/endereco-do-modelo.webp
```

Modelo novo sem a peça solta mostra a capa; sem as duas, o desenho dele.

Objeto que só existe na tela (`ghost`: o celular no suporte, o conteúdo da caixa) sai liso, sem as linhas de camada. Vidro
(`glass`) sai transparente e precisa de mais amostras: troque o `64` por `256`. Peça escura ganha luz de contorno a mais, medida
pela cor dela, para não sumir no card.

## Poses de abertura

`apps/web/src/assets/poses/<endereço>.webp` é o retrato da peça tirado do próprio palco, na pose em que a bancada abre. É
o que sobe no carregamento enquanto a peça da pessoa não fica pronta. As coleções têm o prefixo `colecao-`.

```bash
PLAYWRIGHT=/caminho/do/playwright-core node poses.cjs 0 1 endereco-do-modelo,colecao-lar-doce-lar    # sem o último: todas
command cp -f poses/*.webp ../../apps/web/src/assets/poses/
```

Modelo novo sem a pose usa a peça solta, que tem outro ângulo: a peça parece virar no fim do carregamento.

## Recortes das coleções e dos testes

`apps/web/src/assets/recortes/<endereço>.webp` é a peça sem fundo, usada nas telas Coleções, Oficina e
Estante. Os testes de impressora têm o prefixo `teste-`, e `testes` é o conjunto que aparece na Oficina.

```bash
PLAYWRIGHT=/caminho/do/playwright-core node exportar-colecoes.cjs 0 1 lar-doce-lar    # sem o último: todas
blender -b -P recortes.py -- lar-doce-lar                                             # vários: por vírgula; todos: 0/1
magick recortes/lar-doce-lar.png -trim +repage -quality 84 ../../apps/web/src/assets/recortes/lar-doce-lar.webp
```

Coleção nova sem recorte funciona: a tela retrata a peça na hora. O recorte deixa a abertura imediata.

A lista gira a peça de verdade no lugar do recorte. Para ela entrar na mesma arrumação, a posição de cada peça fica em
`apps/web/src/studio/pack-poses.json`, gerada sem renderizar nada:

```bash
blender -b -P recortes.py -- 0/1 poses             # grava poses.json; copie para o caminho acima
```

Coleção sem posição gravada aparece com as peças lado a lado.

## Cenas da Oficina e da Estante

`cenas.py` monta as imagens que não são de um modelo só: `estante` (a capa da Estante vazia), `vetor`, `caderno` e
`caderno-(grid|dots|lines|blank)`, `qr-(link|wifi|pix|whatsapp)`, `creditos-(10|30|80)` (as moedas da página de créditos, tantas
quantos os créditos do pacote), `plano-(camada|bobina|atelie|fabrica)` (as bobinas dos planos) e as oito das ferramentas
da Oficina: `logo-3d`, `foto-que-acende`, `gaveta`, `raio-x`, `cortar`, `pintar`, `separar-cores`, `quanto-cobrar`, `quanto-resta` e `etiqueta`. Precisa do `qrencode` instalado e de uma cópia de
`public/fonts/biblioteca/Poppins-700.ttf` nesta pasta, com o nome `letra.ttf`.

```bash
blender -b -P cenas.py -- estante,qr-link
magick cenas/estante.png -quality 84 ../../apps/web/src/assets/estante.webp
magick cenas/qr-link.png -trim +repage -quality 84 ../../apps/web/src/assets/recortes/qr-link.webp
```

`escola` e `turma` (catálogo de volta às aulas) usam as peças como saem dos kits. A variável `KIT` diz o kit, o
estilo, o nome, a turma e, se quiser, as três cores:

```bash
P="volta-as-aulas;party;Marina;2º ano B"
KIT="$P;#FFC93C;#2B2350;#FF7D5C" node exportar.cjs 0 1 tag-de-mochila-com-nome,regua-com-nome
KIT="$P;#6B49D6;#FFFFFF;#FFC93C" node exportar.cjs 0 1 porta-canetas,identificador-de-garrafinha
KIT="$P;#FF7D5C;#FFFFFF;#FFC93C" node exportar.cjs 0 1 estojo-com-nome,ponteira-de-lapis-com-nome
KIT="volta-as-aulas;party;ABC;;#6B49D6;#FFFFFF;#FF7D5C" node exportar.cjs 0 1 letras-e-numeros-de-tracar
for n in Ana Bento Helena Theo Lívia Davi; do
  AS="turma-$n-" KIT="turma;rocket;$n;2º ano B" node exportar.cjs 0 1 tag-de-mochila-com-nome,ponteira-de-lapis-com-nome
done
```

`pascoa`, `maes` e `namorados` (coleção do mês) saem em 2560 × 1040, com o lado esquerdo escuro para o texto, e usam o kit inteiro:

```bash
node exportar.cjs 0 1 kit-caca-aos-ovos,kit-dia-das-maes,kit-dia-dos-namorados
blender -b -P cenas.py -- pascoa,maes,namorados
magick cenas/pascoa.png -quality 84 ../../apps/web/src/assets/clube/kit-caca-aos-ovos.webp
magick cenas/maes.png -quality 84 ../../apps/web/src/assets/clube/kit-dia-das-maes.webp
magick cenas/namorados.png -quality 84 ../../apps/web/src/assets/clube/kit-dia-dos-namorados.webp
```
