// node poses.cjs k n [slug,slug] : o retrato de cada modelo e coleção na pose em que a bancada abre, para o carregamento.
// Precisa do site e da API locais no ar e do ImageMagick. PLAYWRIGHT=/caminho/do/playwright-core
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const [, , k = "0", n = "1", only] = process.argv;
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
// Sai aqui, e não direto em apps/web/src/assets/poses: cada arquivo novo lá faz o site local recarregar.
const OUT = path.join(__dirname, "poses"), B = "http://localhost:5173", AT_ONCE = 4;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const products = await (await fetch("http://localhost:3333/personalization/products")).json();
  const b = await chromium.launch({ channel: "chromium", args: ["--use-angle=gl-egl", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const page = await b.newPage();
  await page.goto(B + "/colecoes");
  const ready = await page.evaluate(async () => (await import("/src/studio/ready.ts")).READY.map((pack) => pack.slug));
  await page.close();
  const all = [...products.map(({ slug }) => [slug, `/personalizados/${slug}`]), ...ready.map((slug) => [`colecao-${slug}`, `/colecoes/${slug}`])];
  const list = all.filter(([name], i) => (only ? only.split(",").includes(name) : i % n == k));
  const one = async ([name, url]) => {
    const context = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
    const p = await context.newPage();
    try {
      await p.addInitScript(() => {
        new MutationObserver(() => { const img = document.querySelector(".st-forge-piece.real img.made"); if (img) window.pose = img.src; }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
      });
      await p.goto(B + url);
      await p.waitForFunction(() => window.pose && !document.querySelector(".st-forge"), null, { timeout: 90000 });
      const src = await p.evaluate(() => window.pose);
      execFileSync("magick", ["webp:-", "-resize", "880x520>", "-quality", "82", "-define", "webp:alpha-quality=90", path.join(OUT, `${name}.webp`)], { input: Buffer.from(src.split(",")[1], "base64") });
    } catch (error) {
      console.log("ERRO", name, error.message.split("\n")[0]);
    }
    await context.close();
  };
  let next = 0;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (next < list.length) await one(list[next++]); }));
  console.log("prontas", list.length);
  await b.close();
})();
