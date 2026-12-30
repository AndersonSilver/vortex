// Pinta, só na capa, as peças de colorir: cada espaço entre as linhas ganha uma película de cor.
// Nos jogos de figuras, ficam em branco as que não estão aqui: mostram a peça como ela sai.
window.PAINT = {
  figures: {
    lion: ["#F7C548", "#D9772B"], elephant: ["#9DB9DC", "#F4B8C8"], giraffe: ["#FBD96B", "#B8702F"], hippo: ["#B9A3DC", "#F4B8C8"],
    trex: ["#7CC36A", "#F59B3A"], triceratops: ["#F28C6A", "#FBD96B"], egg_baby: ["#8FD3C8", "#F7C548"], stegosaurus: ["#6FB3E8", "#F28CA8"],
    cow: ["#F4C9A8", "#8A5A3C"], pig: ["#F7A8BC", "#E77A98"], hen: ["#F2A65A", "#D9432F"], barn: ["#D9533F", "#F7C548"],
    fish: ["#F59B3A", "#6FC8E8"], octopus: ["#B48BE0", "#F28CA8"], turtle: ["#8CCB6A", "#4E9E62"], starfish: ["#F7C548", "#F28C6A"],
    apple: ["#E5483F", "#7CC36A"], strawberry: ["#EC5B6B", "#7CC36A"], pineapple: ["#F7C548", "#6DB56A"], watermelon: ["#F2707C", "#6DB56A"],
    rocket: ["#EC5B4F", "#6FB3E8"], planet: ["#F2A65A", "#B48BE0"], ufo: ["#8FD3C8", "#F7E27A"], comet: ["#F7D23E", "#F59B3A"],
    car: ["#E5483F", "#9AD4F0"], bus: ["#F7C02E", "#9AD4F0"], boat: ["#5FA8E0", "#F28C6A"], tractor: ["#6DB56A", "#F7C548"],
    castle: ["#C9B6EC", "#7E6BC9"], princess: ["#F7A8C8", "#F7D774"], dragon: ["#7CC36A", "#F7D774"], crown: ["#F7C02E", "#EC5B8B"],
    duck: ["#F7D23E", "#F59B3A"],
  },
  wheel: ["#F28CA8", "#F7C548", "#7CC9B5", "#8FB4EC", "#C39BE6", "#F5A46B", "#A8D26D"],
};
window.paintCover = (template, built, design, G) => {
  if (!/^coloring_/.test(template) || template === "coloring_puzzle") return;
  const spots = design.objects.filter((o) => o.kind === "figure");
  built.objects.forEach((object) => {
    const body = object.slabs.find((s) => s.color === "a" && s.z1 === Math.max(...object.slabs.filter((q) => q.color === "a").map((q) => q.z1)));
    const lines = object.slabs.find((s) => s.part === "Linhas");
    if (!body || !lines || object.hidden) return;
    const box = G.boundsOf(body.region), [x, y] = [(box.minX + box.maxX) / 2, (box.minY + box.maxY) / 2];
    const cells = G.subtract(G.offset(body.region, -0.9), lines.region).filter((c) => G.area([c]) > 1.5).sort((a, b) => G.area([b]) - G.area([a]));
    const film = (cell, color) => object.slabs.push({ part: "Tinta", color, region: [cell], z0: body.z1, z1: body.z1 + 0.15 });
    if (template === "coloring_mandala") {
      // Espaços iguais na volta toda têm a mesma área e a mesma distância do centro: levam a mesma cor.
      const seen = [];
      for (const cell of cells) {
        const b = G.boundsOf([cell]), at = [G.area([cell]), Math.hypot((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2)];
        let i = seen.findIndex((s) => Math.abs(s[0] - at[0]) < at[0] * 0.12 && Math.abs(s[1] - at[1]) < 3);
        if (i < 0) i = seen.push(at) - 1;
        film(cell, PAINT.wheel[i % PAINT.wheel.length]);
      }
    } else if (template === "coloring_name") {
      // O maior é o fundo em volta das letras: fica branco.
      cells.slice(1).forEach((cell, i) => film(cell, PAINT.wheel[(i * 3) % PAINT.wheel.length]));
    } else {
      const near = spots.map((o) => [Math.hypot(o.x - x, o.y - y), o]).sort((a, b) => a[0] - b[0])[0];
      const colors = near && near[0] < 12 && PAINT.figures[near[1].figure];
      if (colors) cells.forEach((cell) => film(cell, G.area([cell]) > G.area(body.region) * 0.09 ? colors[0] : colors[1]));
    }
  });
};
