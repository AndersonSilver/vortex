// KIT="volta-as-aulas;party;Marina;2º ano B;#FFC93C;#2B2350;#FF7D5C" node exportar.cjs 0 1 slugs : as peças como saem no kit (chave;estilo;nome;turma;cores, que tiram a estampa), em mesh/kit-<slug>. AS troca o começo do nome
// node exp.cjs k n [slug,slug] : exporta as peças montadas, em mm, com cor e eixo de impressão
// "opcoes" em ajustes.json liga opções do modelo só na capa, como o livro no suporte. SOLTA=1 deixa de fora, para a peça solta.
const MAIS=require("./ajustes.json");const fs=require("fs"),as=process.env.AS??(process.env.KIT?"kit-":"");(async()=>{const [,,k,n,only]=process.argv;const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
const b=await chromium.launch(),p=await b.newPage();
await p.addInitScript(()=>performance.setResourceTimingBufferSize(9000));
fs.mkdirSync("mesh",{recursive:true});p.setDefaultTimeout(60000);
await p.goto("http://localhost:5173/personalizados",{waitUntil:"networkidle"});
await p.addScriptTag({path:__dirname+"/pintar.js"});
const list=await p.evaluate(async()=>{const {api}=await import("/src/lib/api-client.ts");window.api=api;/* Depois de uma edição o Vite serve o módulo com ?t=; importar sem isso traz outra cópia, sem as fontes. */const live=f=>import(performance.getEntriesByType("resource").map(e=>e.name).filter(n=>n.includes(f)).pop()??f);window.M={mesh:await live("/src/studio/mesh.ts"),looks:await live("/src/studio/looks.ts"),models:await live("/src/studio/models.ts"),design:await live("/src/studio/design.ts"),kit:await live("/src/studio/model-kit.ts"),geometry:await live("/src/studio/geometry.ts"),vases:await live("/src/studio/vases.ts")};
return (await api.get("/personalization/products")).data.map(x=>[x.slug,x.previewTemplate,x.name])});
if(k==0)fs.writeFileSync("list.json",JSON.stringify(list));
for(const [slug,tpl] of list.filter(([s],i)=>only?only.split(",").includes(s):i%n==k)){try{
const r=await p.evaluate(async([slug,kit,extra])=>{const x=(await api.get("/personalization/products/"+slug)).data;const t=x.previewTemplate,m=M.models.MODELS[t],f=x.fonts[0];
let o=M.looks.initialProject(t,m,{url:f.fileUrl,name:f.name},x.textFields[0]?.placeholder||"Maria");
if(kit){const [key,theme,name,line,...tones]=kit.split(";"),{KITS}=await import("/src/studio/kit-list.ts"),{kitProject}=await import("/src/studio/kits.ts"),K=KITS.find(q=>q.key===key);o=kitProject(K,K.pieces.find(q=>q.slug===slug)??{slug,count:1},x,f,{name,theme,colors:Object.fromEntries(tones.map((c,i)=>["color"+"ABC"[i],c])),counts:{},lines:{line}},null);if(tones.length)o.params={...o.params,pattern:"none"}}
for(const u of [M.kit.NUMBER_FONT.url,...o.design.objects.filter(q=>q.kind==="text").map(q=>q.fontUrl)])await M.design.ensureFont(u).catch(()=>new Promise(r=>setTimeout(r,3000)).then(()=>M.design.ensureFont(u)));
if(extra)o.params={...o.params,...extra};
let made=M.models.buildPiece(m,o.design,o.params);await Promise.all(made.objects.flatMap(q=>q.slabs.map(s=>s.ready?.())));const built={...made,objects:made.objects.map(q=>({...q,slabs:[...q.slabs]}))};paintCover(t,built,o.design,M.geometry);const meta=[],bufs=[];
const enc=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)};
// Foto acesa: a cor muda de ponto a ponto e vai num arquivo à parte.
const tones=[];let toned=0;const tint=q=>{const c=q.getAttribute("color");if(!c)return {};const f=new Float32Array(c.count*3);for(let i=0;i<c.count;i++){f[i*3]=c.getX(i);f[i*3+1]=c.getY(i);f[i*3+2]=c.getZ(i)}const at=toned;toned+=f.length;tones.push(enc(f));return {tint:at}};
const add=(ob,ghost)=>{if(ob.hidden)return;for(const s of ob.slabs){if(s.hole)continue;const g=M.mesh.buildPreviewGroup({...built,objects:[{...ob,slabs:[s]}],ghosts:[]},o.params);
for(const c of g.children){const q=c.geometry.index?c.geometry.toNonIndexed():c.geometry;const a=q.getAttribute("position").array;meta.push({object:ob.name,part:s.part,color:"#"+c.material.color.getHexString(),ghost,...(ob.glow?{neon:true}:{}),...(s.glass?{glass:true}:{}),y:!!(ob.lay||ob.lid||s.wrap||s.shell||s.thread),smooth:!!(s.wrap||s.shell||s.thread),n:a.length,...tint(q)});bufs.push(enc(a instanceof Float32Array?a:new Float32Array(a)))}}};
built.objects.forEach(q=>add(q,false));(built.ghosts??[]).forEach(q=>add(q,!q.printed));
// Vaso: onde fica a boca, para os ramos saírem por ela. O vão é aberto em cima, então basta medir lá no alto.
let mouth;if(t in M.vases.VASES){const v=M.vases.VASES[t]();let [n,sx,sy]=[0,0,0];for(let z=v.box.z[1]-2;!n&&z>0;z-=4)for(let x=v.box.x[0];x<v.box.x[1];x+=2)for(let y=v.box.y[0];y<v.box.y[1];y+=2)if(v.core(x,y,z)<-2.4){n++;sx+=x;sy+=y}
let tall=v.box.z[1];top:for(;tall>0;tall-=.5)for(let x=v.box.x[0];x<v.box.x[1];x+=1.5)for(let y=v.box.y[0];y<v.box.y[1];y+=1.5)if(v.body(x,y,tall)<0)break top;
mouth={x:sx/n,y:sy/n,r:Math.sqrt(n*4/Math.PI),tall}}
return {mouth,meta,bufs,tones,ground:built.ground,elev:m.elevation,az:m.azimuth,size:built.size}},[slug,process.env.KIT,process.env.SOLTA?null:MAIS[slug]?.opcoes]);
fs.writeFileSync(`mesh/${as}${slug}.bin`,Buffer.concat(r.bufs.map(x=>Buffer.from(x,"base64"))));delete r.bufs;if(r.tones.length)fs.writeFileSync(`mesh/${as}${slug}.cor`,Buffer.concat(r.tones.map(x=>Buffer.from(x,"base64"))));delete r.tones;fs.writeFileSync(`mesh/${as}${slug}.json`,JSON.stringify({slug,tpl,...r}))}catch(e){console.log("ERRO",slug,e.message.split("\n")[0])}}
await b.close()})().catch(e=>{console.log("ERRO",e.message);process.exit(1)});
