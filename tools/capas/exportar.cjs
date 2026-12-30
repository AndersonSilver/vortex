// node exp.cjs k n [slug,slug] : exporta as peças montadas, em mm, com cor e eixo de impressão
const fs=require("fs");(async()=>{const [,,k,n,only]=process.argv;const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
const b=await chromium.launch(),p=await b.newPage();
await p.goto("http://localhost:5173/entrar",{waitUntil:"networkidle"});await p.fill('input[type="email"]',process.env.ADMIN_EMAIL);await p.fill('input[type="password"]',process.env.ADMIN_PASSWORD);await p.click('button[type="submit"]');await p.waitForTimeout(1200);
fs.mkdirSync("mesh",{recursive:true});p.setDefaultTimeout(60000);
await p.goto("http://localhost:5173/personalizados",{waitUntil:"networkidle"});
await p.addScriptTag({path:__dirname+"/pintar.js"});
const list=await p.evaluate(async()=>{const {api}=await import("/src/lib/api-client.ts");window.api=api;window.M={mesh:await import("/src/studio/mesh.ts"),looks:await import("/src/studio/looks.ts"),models:await import("/src/studio/models.ts"),design:await import("/src/studio/design.ts"),kit:await import("/src/studio/model-kit.ts"),geometry:await import("/src/studio/geometry.ts")};
return (await api.get("/personalization/products")).data.map(x=>[x.slug,x.previewTemplate,x.name])});
if(k==0)fs.writeFileSync("list.json",JSON.stringify(list));
for(const [slug,tpl] of list.filter(([s],i)=>only?only.split(",").includes(s):i%n==k)){try{
const r=await p.evaluate(async slug=>{const x=(await api.get("/personalization/products/"+slug)).data;const t=x.previewTemplate,m=M.models.MODELS[t],f=x.fonts[0];
const o=M.looks.initialProject(t,m,{url:f.fileUrl,name:f.name},x.textFields[0]?.placeholder||"Maria");
await Promise.allSettled([M.kit.NUMBER_FONT.url,...o.design.objects.filter(q=>q.kind==="text").map(q=>q.fontUrl)].map(M.design.ensureFont));
const made=M.models.buildPiece(m,o.design,o.params);const built={...made,objects:made.objects.map(q=>({...q,slabs:[...q.slabs]}))};paintCover(t,built,o.design,M.geometry);const meta=[],bufs=[];
const enc=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
const add=(ob,ghost)=>{if(ob.hidden)return;for(const s of ob.slabs){if(s.hole)continue;const g=M.mesh.buildPreviewGroup({...built,objects:[{...ob,slabs:[s]}],ghosts:[]},o.params);
for(const c of g.children){const q=c.geometry.index?c.geometry.toNonIndexed():c.geometry;const a=q.getAttribute("position").array;meta.push({object:ob.name,part:s.part,color:"#"+c.material.color.getHexString(),ghost,y:!!(ob.lay||ob.lid||s.wrap||s.shell||s.thread),smooth:!!(s.wrap||s.shell||s.thread),n:a.length});bufs.push(enc(a instanceof Float32Array?a:new Float32Array(a)))}}};
built.objects.forEach(q=>add(q,false));(built.ghosts??[]).forEach(q=>add(q,true));
return {meta,bufs,ground:built.ground,elev:m.elevation,az:m.azimuth,size:built.size}},slug);
fs.writeFileSync(`mesh/${slug}.bin`,Buffer.concat(r.bufs.map(x=>Buffer.from(x,"base64"))));delete r.bufs;fs.writeFileSync(`mesh/${slug}.json`,JSON.stringify({slug,tpl,...r}))}catch(e){console.log("ERRO",slug,e.message.split("\n")[0])}}
await b.close()})().catch(e=>{console.log("ERRO",e.message);process.exit(1)});
