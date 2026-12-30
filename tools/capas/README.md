# Capas dos modelos

Imagens da lista do estúdio (`apps/web/src/assets/capas/<endereço-do-modelo>.webp`). Não são fotos: cada
uma é a peça do próprio estúdio, com o desenho de abertura, renderizada no Blender num cenário.

Para refazer ou criar a de um modelo novo, com a API e o site locais no ar, dentro desta pasta:

```bash
python3 baixar-cenario.py                          # plantas, madeiras e luz do Poly Haven (CC0), uma vez só
ADMIN_EMAIL=... ADMIN_PASSWORD=... PLAYWRIGHT=/caminho/do/playwright-core node exportar.cjs 0 1
blender -b -P render.py -- endereco-do-modelo      # vários: separe por vírgula; todos: 0/1
magick out/endereco-do-modelo.png -resize 640x480^ -gravity center -extent 640x480 -quality 82 ../../apps/web/src/assets/capas/endereco-do-modelo.webp
```

`pintar.js` põe cor nas peças de colorir, só na capa, para mostrar como ficam pintadas.
`ajustes.json` guarda o que foge da regra: posição, cor do papel, tema do cenário e ângulo. O render usa a
placa de vídeo (OptiX). Uma foto real enviada no cadastro do modelo substitui a capa.

Vaso sai com ramos de eucalipto, feitos no próprio `render.py`: o exportador mede onde fica a boca de cada um.
