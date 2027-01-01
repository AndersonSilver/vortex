# blender -b -P cenas.py -- [cenas, por vírgula] [res%] [amostras]
# Imagens das telas Oficina, Estante e Créditos, em cenas/. Cenas: estante, vetor, caderno, caderno-(grid|dots|lines|blank),
# escola, turma, pascoa, maes, namorados, qr-(link|wifi|pix|whatsapp), creditos-(10|30|80), plano-(camada|bobina|atelie|fabrica),
# logo-3d, foto-que-acende, gaveta, raio-x, cortar, pintar, separar-cores, quanto-cobrar, quanto-resta, etiqueta. A da estante e a escola usam as peças que `exportar.cjs` deixou em mesh/. Precisa do `qrencode`.
import sys,os,math,random,subprocess
D=os.path.dirname(os.path.abspath(__file__));arg=sys.argv[sys.argv.index("--")+1:]
SCENES=arg[0].split(",");PCT=int(arg[1]) if len(arg)>1 else 100;SPP=int(arg[2]) if len(arg)>2 else 128
# Materiais, luz e câmera são os mesmos das capas: aproveita o render.py até onde ele começa a montar os modelos.
sys.argv=[sys.argv[0],"--","-",str(PCT),str(SPP)]
exec(open(D+"/render.py").read().split("def studio(")[0].replace("os.path.abspath(__file__)",repr(D+"/render.py")))
import bmesh
def reset(w,h,clear):
    for o in list(S.collection.objects):
        if o is not cam:bpy.data.objects.remove(o,do_unlink=True)
    MATS.clear();S.render.resolution_x,S.render.resolution_y=w,h;S.render.film_transparent=clear;S.render.image_settings.color_mode="RGBA" if clear else "RGB";cam.data.dof.use_dof=False;cam.data.shift_x=cam.data.shift_y=0;cam.data.sensor_width=36
    bg=wt.nodes["Background"];[wt.links.remove(l) for l in list(bg.inputs[0].links)];bg.inputs[0].default_value=(.82,.79,1,1);bg.inputs[1].default_value=.42
def save(name):S.render.filepath=f"{D}/cenas/{name}.png";bpy.ops.render.render(write_still=True);print("PRONTO",name,flush=True)
def model(slug,M,tint={}):
    """Um modelo do estúdio, em mm, de pé."""
    J=json.load(open(f"{D}/mesh/{slug}.json"));V=np.fromfile(f"{D}/mesh/{slug}.bin","<f4").reshape(-1,3);lo,hi=V.min(0),V.max(0);size=float(max(hi-lo));at=0;groups={}
    T=np.fromfile(f"{D}/mesh/{slug}.cor","<f4").reshape(-1,3) if any("tint" in m for m in J["meta"]) else None;tones={}
    up=M@Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))@Matrix.Translation((-(lo[0]+hi[0])/2,-lo[1],-(lo[2]+hi[2])/2))
    for m in J["meta"]:
        n=m["n"]//3;groups.setdefault((tint.get(m["color"],m["color"]),"y" if m["y"] else "z","lit" if "tint" in m else "fine" if J.get("mouth") else kind(m),m["smooth"]),[]).append(V[at:at+n]);at+=n
        if "tint" in m:tones.setdefault(m["color"],[]).append(T[m["tint"]//3:m["tint"]//3+n])
    for(c,ax,kd,sm),vs in groups.items():
        v=np.concatenate(vs);u,ix=np.unique(v.round(4),axis=0,return_inverse=True);f=ix.reshape(-1,3);f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
        me=bpy.data.meshes.new("x");me.vertices.add(len(u));me.vertices.foreach_set("co",u.ravel());me.loops.add(len(f)*3);me.loops.foreach_set("vertex_index",f.ravel().astype("i4"));me.polygons.add(len(f));me.polygons.foreach_set("loop_start",np.arange(0,len(f)*3,3,dtype="i4"));me.update();me.validate()
        if kd=="lit":
            tone=np.ones((len(u),4),"f4");tone[ix.reshape(-1),:3]=np.concatenate(tones[c]);me.color_attributes.new("cor","FLOAT_COLOR","POINT").data.foreach_set("color",tone.ravel())
        me.materials.append(plastic(c,ax,size,kd));me.polygons.foreach_set("use_smooth",np.ones(len(me.polygons),bool));me.set_sharp_from_angle(angle=math.radians(50 if sm else 32));o=bpy.data.objects.new("x",me);S.collection.objects.link(o);o.matrix_world=up
    return hi-lo
def paint(h,rough=.45,metal=0,glow=0):
    m,t,b=mat("t");b.inputs["Base Color"].default_value=lin(h);b.inputs["Roughness"].default_value=rough;b.inputs["Metallic"].default_value=metal
    if glow:b.inputs["Emission Color"].default_value=lin(h);b.inputs["Emission Strength"].default_value=glow
    return m
def solid(o,M):
    """Curva vira malha, para o enquadramento medir o tamanho certo."""
    S.collection.objects.link(o);dg=bpy.context.evaluated_depsgraph_get();dg.update();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));bpy.data.objects.remove(o);me.polygons.foreach_set("use_smooth",np.ones(len(me.polygons),bool));me.set_sharp_from_angle(angle=math.radians(32));q=bpy.data.objects.new("m",me);S.collection.objects.link(q);q.matrix_world=M;return q
def slab(rings,z0,z1,m,M=Matrix(),bev=.012):
    """Desenho chato com espessura. Os contornos de dentro viram furo."""
    c=bpy.data.curves.new("c","CURVE");c.dimensions="2D";c.fill_mode="BOTH";c.extrude=(z1-z0)/2-bev;c.bevel_depth=bev;c.bevel_resolution=3;c.offset=-bev
    for r in rings:
        s=c.splines.new("POLY");s.points.add(len(r)-1);s.use_cyclic_u=True
        for p,(x,y) in zip(s.points,r):p.co=(x,y,0,1)
    c.materials.append(m);return solid(bpy.data.objects.new("c",c),M@Matrix.Translation((0,0,(z0+z1)/2)))
def arc(x,y,r,a=0,b=360,n=96):return [(x+r*math.cos(math.radians(a+(b-a)*i/n)),y+r*math.sin(math.radians(a+(b-a)*i/n))) for i in range(n+(b-a<360))]
def rrect(w,h,r,x=0,y=0):return [p for cx,cy,a in((w/2-r,h/2-r,0),(-w/2+r,h/2-r,90),(-w/2+r,-h/2+r,180),(w/2-r,-h/2+r,270)) for p in arc(x+cx,y+cy,r,a,a+90,12)]
def look(tg,az,el,dist):
    cam.location=tg+dist*Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)));cam.rotation_euler=(tg-cam.location).to_track_quat("-Z","Y").to_euler()
def frame(fill=.96):
    """Enquadra tudo o que está em cena."""
    bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();pts=[o.matrix_world@Vector(c) for o in S.collection.objects if o.type in("MESH","CURVE","FONT") for c in o.evaluated_get(dg).bound_box]
    I=cam.matrix_world.inverted();q=[I@p for p in pts];xs=[-p.x/p.z for p in q];ys=[-p.y/p.z for p in q];ra=S.render.resolution_x/S.render.resolution_y
    half=max((max(xs)-min(xs))/2,(max(ys)-min(ys))/2*ra)/fill;cam.data.lens=18/half;cam.data.shift_x=(max(xs)+min(xs))/4/half;cam.data.shift_y=(max(ys)+min(ys))/4/half
def lamps(tg,az,rad,rim=1):
    turn=Matrix.Rotation(az,3,"Z")
    for at,size,power,color in(((-1.7,-2.2,2.3),1.6,95,(1,.97,.93)),((2.4,-2,.4),2.4,24,(.88,.86,1)),((2,1.7,1.4),1.1,120*rim,(.52,.28,1)),((-2.2,1.6,-.6),1.1,70*rim,(.8,.4,1))):area(tg+turn@Vector(at)*rad,tg,size*rad,power*rad*rad,color)
# ---- Estante ----
def estante():
    reset(2560,1040,False);wt.nodes["Background"].inputs[0].default_value=(.3,.24,.5,1);wt.nodes["Background"].inputs[1].default_value=.16
    wall=plaster("#2a2536");plane(60,Matrix.Translation((0,.75,0))@Matrix.Rotation(math.radians(90),4,"X"),wall)
    board=wood("walnut_veneer",.45,(.75,.42));STEP=2.42
    for r in range(-1,3):
        z=r*STEP;box((26,1.62,.11),Matrix.Translation((0,-.06,z-.055)),board,.012)
        # Fita de LED embaixo da tábua de cima: é ela que ilumina a fileira.
        box((26,.03,.03),Matrix.Translation((0,.66,z-.13)),paint("#b9a0ff",glow=5),.004)
    ROWS=[[("calendario-eterno",1,-8),("vaso-origami",1.18,20),("buque-com-nome-no-vaso",1.02,-6),("torre-de-dados",1.06,-24),("vaso-drusa",1,10)],[("vaso-redemoinho",1.2,0),("luminaria-de-cena",1.12,-7),("trofeu",1.25,12),("vaso-babado",1.25,0),("letra-floral",1.2,-12)]]
    # O lado esquerdo fica vago e na sombra: é onde entra o texto da tela.
    for r,row in enumerate(ROWS):
        x=-.95 if r else -.55
        for slug,k,turn in row:
            w=json.load(open(f"{D}/mesh/{slug}.json"));V=np.fromfile(f"{D}/mesh/{slug}.bin","<f4").reshape(-1,3);sz=(V.max(0)-V.min(0))*k/100;a=math.radians(turn);wide=abs(sz[0]*math.cos(a))+abs(sz[2]*math.sin(a))*.6
            model(slug,Matrix.Translation((x+wide/2,-.18,r*STEP))@Matrix.Rotation(a,4,"Z")@Matrix.Scale(k/100,4));x+=wide+.3
    for r in range(2):
        for x in(.2,2.2,4.2,6.2):area((x,-1.15,(r+1)*STEP-.2),(x,.1,r*STEP+.5),.9,46,(1,.94,.87))
        for x in(1.2,3.6,6):area((x,.1,r*STEP+2.2),(x,.75,r*STEP+.9),1.1,15,(.62,.45,1))
    area((1,-8,5),(3.4,0,2.2),3,620,(1,.96,.93))
    tg=Vector((1.75,0,2.16));look(tg,0,.045,15);cam.data.lens=36/(12.6/15)
    S.view_settings.exposure=-.1;cam.data.dof.use_dof=True;cam.data.dof.focus_distance=14.9;cam.data.dof.aperture_fstop=.5;save("estante")
# ---- Volta às aulas ----
def escola():
    """Mesa de estudo com o kit montado. O lado esquerdo fica na sombra: é onde entra o texto da tela."""
    reset(2560,1040,False);wt.nodes["Background"].inputs[0].default_value=(.3,.24,.5,1);wt.nodes["Background"].inputs[1].default_value=.2
    plane(60,Matrix.Translation((0,2.3,0))@Matrix.Rotation(math.radians(90),4,"X"),plaster("#3a3348"))
    box((40,5.4,.2),Matrix.Translation((0,-.4,-.1)),wood("walnut_veneer",.4,(.85,.9)),.03)
    F=Matrix.Rotation(math.radians(-90),4,"X")
    def at(x,y,z=0,turn=0,k=1):return Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(turn),4,"Z")@Matrix.Scale(k/100,4)
    def book(x,y,z,w,l,t,turn,cover):
        M=Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(turn),4,"Z");c=paper(cover,.5)
        for q in(.012,t-.012):box((w,l,.024),M@Matrix.Translation((0,0,q)),c,.01)
        box((.024,l,t),M@Matrix.Translation((-w/2+.012,0,t/2)),c,.01);box((w-.05,l-.05,t-.05),M@Matrix.Translation((.01,0,t/2)),paper("#f3ecdc"),.004);return M
    # Fundo: letras de traçar encostadas nos livros, copo de lápis e garrafinha.
    z=0
    for w,l,t,turn,c in((2.5,1.5,.2,3,"#3b2d73"),(2.3,1.4,.16,-2,"#e9a83a"),(2.1,1.3,.18,2,"#d86f55")):book(2.55,1.15,z,w,l,t,turn,c);z+=t
    model("kit-letras-e-numeros-de-tracar",Matrix.Translation((2.5,.95,z))@Matrix.Rotation(math.radians(-14),4,"X")@Matrix.Scale(.0128,4))
    model("kit-porta-canetas",at(.95,.78,0,2,1.05))
    # Lápis no copo, com a ponteira para cima.
    for x,y,tilt,lean,spin in((.78,.86,-9,4,14),(1.0,.98,3,-3,-10),(1.16,.8,12,5,8)):
        model("kit-ponteira-de-lapis-com-nome",Matrix.Translation((x,y,.92))@Matrix.Rotation(math.radians(tilt),4,"Y")@Matrix.Rotation(math.radians(lean),4,"X")@Matrix.Rotation(math.radians(spin),4,"Z")@Matrix.Rotation(math.radians(90),4,"Y")@Matrix.Scale(.0105,4)@Matrix.Translation((0,0,-8)))
    model("kit-identificador-de-garrafinha",at(4.32,.8,0,-8,1.12))
    model("carimbo-da-professora",at(5.3,.2,0,-16,1.15),{"#ffc93c":"#f2b632","#ff6b6b":"#ff7d5c","#f0ddbb":"#fff4e4"})
    # Frente: caderno com a régua e o separador, a tag e o estojo.
    M=book(1.5,-.86,0,2.1,1.62,.13,-8,"#3b2d73")
    model("kit-regua-com-nome",Matrix.Translation((1.5,-1.3,.131))@Matrix.Rotation(math.radians(-5),4,"Z")@F@Matrix.Scale(.0108,4)@Matrix.Translation((0,0,-18)))
    model("kit-tag-de-mochila-com-nome",Matrix.Translation((1.6,-.56,.131))@Matrix.Rotation(math.radians(-13),4,"Z")@F@Matrix.Scale(.0142,4)@Matrix.Translation((0,0,-27)))
    model("kit-estojo-com-nome",at(3.8,-.86,0,-13,1.06))
    # Luz de janela pela direita e o contorno roxo da casa.
    area((7.2,-3.4,5),(2.8,.1,.4),1.8,760,(1,.92,.82));area((-.6,-5,3.6),(2.6,0,.5),3,110,(.9,.88,1));area((4.8,2,3.2),(3,0,.6),1.6,90,(.6,.42,1));area((2.6,1.9,3.3),(2.6,2.3,1.4),1.4,42,(.66,.52,1))
    tg=Vector((1.72,-.02,.5));look(tg,0,.38,15);cam.data.lens=36/(8.7/15)
    S.view_settings.exposure=-.05;cam.data.dof.use_dof=True;cam.data.dof.focus_distance=15.3;cam.data.dof.aperture_fstop=.4;save("escola")
def turma():
    """As peças da turma arrumadas para entregar: um conjunto para cada nome."""
    reset(1600,1160,True);F=Matrix.Rotation(math.radians(-90),4,"X")
    def lay(slug,x,y,turn,k,z=0):model(slug,Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(turn),4,"Z")@F@Matrix.Scale(k/100,4))
    for i,n in enumerate(("Ana","Bento","Helena","Theo","Lívia","Davi")):
        c,r=i%3,i//3;x,y=(c-1)*1.12,.62-r*1.42;t=(-5,3,-2,4,-3,5)[i]
        lay(f"turma-{n}-tag-de-mochila-com-nome",x,y,t,1.18);lay(f"turma-{n}-ponteira-de-lapis-com-nome",x+.02,y-.62,-t*.8,.64,.02)
    tg=Vector((0,-.35,0));look(tg,math.radians(-7),math.radians(64),9);frame(.97)
    lamps(tg,math.radians(-7),2.1,.45);area(tg+Vector((-1,-3.5,4.5)),tg,2.5,150,(1,.97,.93));save("turma")
def piece(slug,name,M):
    """Uma peça só de um kit, em mm, deitada com a frente para cima e centrada nela mesma."""
    J=json.load(open(f"{D}/mesh/{slug}.json"));V=np.fromfile(f"{D}/mesh/{slug}.bin","<f4").reshape(-1,3);at=0;own=[]
    for m in J["meta"]:
        n=m["n"]//3
        if m["object"]==name:own.append((m,V[at:at+n]))
        at+=n
    v=np.concatenate([q for _,q in own]);lo,hi=v.min(0),v.max(0)
    for m,q in own:
        u,ix=np.unique(q.round(4),axis=0,return_inverse=True);f=ix.reshape(-1,3);f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
        me=bpy.data.meshes.new("x");me.from_pydata(u.tolist(),[],f.tolist());me.materials.append(plastic(m["color"],"z",90,kind(m)));me.set_sharp_from_angle(angle=math.radians(32));o=bpy.data.objects.new("x",me);S.collection.objects.link(o);o.matrix_world=M@Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2]))
def spread(tone,wall):
    """Mesa vista quase de cima. O lado esquerdo fica na sombra: é onde entra o texto da tela."""
    reset(2560,1040,False);wt.nodes["Background"].inputs[0].default_value=(.3,.24,.5,1);wt.nodes["Background"].inputs[1].default_value=.2
    box((40,40,.2),Matrix.Translation((0,0,-.1)),tone,.03)
    area((8,1.5,5.5),(2.6,0,0),2,820,(1,.93,.84));area((-1,-5,4),(2.6,0,0),3,90,(.9,.88,1));area((3,5,3),(3,0,0),1.8,110,(.62,.46,1))
    tg=Vector((1.72,0,0));look(tg,0,math.radians(62),15);cam.data.lens=36/(9.2/15);S.view_settings.exposure=.02
def easteregg(x,y,size,turn,hue,lean=0):
    m=paint(hue,.38);prof=[(size*.5*math.sin(a)*(1-.14*math.cos(a)),-size*.66*math.cos(a)) for a in(i*math.pi/48 for i in range(49))]
    lathe(prof,m,Matrix.Translation((x,y,size*.48))@Matrix.Rotation(math.radians(turn),4,"Z")@Matrix.Rotation(math.radians(86+lean),4,"X"))
def pascoa():
    K="kit-caca-aos-ovos";spread(wood("white_oak_veneer",.4,(.55,.32)),None)
    def lay(name,x,y,turn,k=1.95,z=0):piece(K,name,Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(turn),4,"Z")@Matrix.Scale(k/100,4))
    lay("Coelho da cesta",2.0,-.02,7,2.3);lay("Nome com orelhas",3.62,1.05,-5,2.1);lay("Molde de pegadas",3.72,-.62,6,1.9)
    lay("Placa Por aqui",5.25,.72,-9,1.75);lay("Palito 1",.72,.3,13,1.9);lay("Ovo com o nome",5.05,-1.0,-12,1.9);lay("Ovo zigue-zague",.55,-1.15,-9,1.7)
    for i,(x,y,t) in enumerate(((2.62,1.38,8),(5.95,-.3,-14),(2.75,-1.45,12),(1.3,1.42,-8)),1):lay(f"Ficha {i}",x,y,t,1.75)
    for x,y,s,t,h in((4.55,1.72,.42,30,"#f7d98a"),(5.95,-1.45,.46,-35,"#f6b3c8"),(-.25,1.1,.4,64,"#c9b6f2"),(1.28,-1.55,.38,-60,"#f6b3c8")):easteregg(x,y,s,t,h)
    save("pascoa")
def maes():
    K="kit-dia-das-maes";spread(wood("white_oak_veneer",.4,(.7,.27)),None)
    def lay(name,x,y,turn,k=1.95,z=0):piece(K,name,Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(turn),4,"Z")@Matrix.Scale(k/100,4))
    lay("Topo de bolo",2.1,.46,5,1.75);lay("Porta-copo",3.9,-.72,-7,1.95);lay("Palito de vaso",5.4,.55,-9,1.8);lay("Marcador de livro",.55,-.1,9,1.75)
    lay("Tag de presente",3.85,1.12,-4,1.75);lay("Coração",1.62,-1.12,-11,1.8);lay("Plaquinha Davi",2.55,-1.02,24,1.8);lay("Plaquinha Lia",2.5,-1.5,8,1.8)
    lay("Vale Um abraço",5.35,-1.5,7,1.6);lay("Vale Café na cama",5.5,-.92,-4,1.6,.04)
    save("maes")
def namorados():
    K="kit-dia-dos-namorados";spread(wood("white_oak_veneer",.34,(.7,.27)),None)
    def lay(name,x,y,turn,k=1.95,z=0):piece(K,name,Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(turn),4,"Z")@Matrix.Scale(k/100,4))
    # As duas partes do coração andam juntas: cada uma entra no lugar que tem dentro dele.
    def heart(x,y,turn,k):
        t=math.radians(turn)
        for n,dx in(("Metade Ana",-.153),("Metade Leo",.196)):lay(n,x+dx*k*math.cos(t),y+dx*k*math.sin(t),turn,k)
    lay("Topo de bolo",2.1,.62,4,1.5);heart(.62,-.72,10,1.85);lay("Calendário",3.98,.44,-6,1.95)
    lay("Porta-copo Ana",2.15,-1.02,-5,1.5);lay("Porta-copo Leo",3.335,-1.124,-5,1.5)
    lay("Flor de coração",5.5,.42,-11,1.8);lay("Carta de presente",4.95,-1.22,8,1.7)
    lay("Vale Um beijo",.42,.62,-12,1.5)
    save("namorados")
# ---- Vetor ----
BG,SUN,FAR,NEAR,SNOW="#5a37d8","#ffb547","#a88bff","#2a1f52","#ffffff"
top=lambda x,p:max(y0+(y1-y0)*(x-x0)/(x1-x0) if x0<=x<=x1 else -9 for(x0,y0),(x1,y1) in zip(p,p[1:]))
FARP=[(-1,-.35),(-.45,.12),(-.2,-.08),(.3,.05),(.62,.3),(1,-.1)];NEARP=[(-1,-.45),(-.62,-.22),(-.08,.42),(.4,-.12),(.62,-.02),(1,-.42)]
def hill(p,r=.985):
    ring=lambda x:math.sqrt(max(0,r*r-x*x));xs=sorted({*[x for x,_ in p if abs(x)<r],*[-r+2*r*i/90 for i in range(1,90)]});cut=[(x,min(ring(x),top(x,p)),-ring(x)) for x in xs];cut=[c for c in cut if c[1]-c[2]>.03]
    return [(x,y) for x,y,_ in cut]+[(x,y) for x,_,y in reversed(cut)]
CAP=[(-.08,.42),(.115,.2025),(.05,.14),(-.02,.23),(-.1,.12),(-.18,.22),(-.265,.2018)]
def inside(x,y,ring):
    c=False
    for(x0,y0),(x1,y1) in zip(ring,ring[1:]+ring[:1]):
        if(y0>y)!=(y1>y) and x<(x1-x0)*(y-y0)/(y1-y0)+x0:c=not c
    return c
def vetor():
    reset(2000,1000,True);G=[(BG,[arc(0,0,1)]),(SUN,[arc(.4,.44,.27)]),(FAR,[hill(FARP)]),(NEAR,[hill(NEARP)]),(SNOW,[CAP])]
    # Atrás, a imagem em quadradinhos; na frente, uma camada para cada cor.
    U=Matrix.Rotation(math.radians(90),4,"X");n=23;s=2.3/n;slab([rrect(2.46,2.46,.1)],-.09,-.02,paint("#f4f1fa",.6),U)
    for i in range(n):
        for j in range(n):
            x,y=(i+.5)*s-1.15,(j+.5)*s-1.15;c=next((c for c,r in reversed(G) if inside(x,y,r[0])),None)
            if c:
                h=c.lstrip("#");k=1+.1*math.sin(i*12.9+j*78.2);c="#"+"".join(f"{min(255,round(int(h[q:q+2],16)*k)):02x}" for q in(0,2,4));box((s*.93,s*.93,.03),U@Matrix.Translation((x,y,-.005)),paint(c,.6),.004)
    for q,(c,r) in enumerate(G):z=2+q*.95;slab(r,z,z+.08,paint(c,.36),U)
    az=math.radians(-47);tg=Vector((0,-2.9,0));look(tg,az,math.radians(10),17);frame();lamps(tg,az,3,.4);S.view_settings.exposure=.5;save("vetor")
# ---- Caderno ----
def page(ruling):
    """A folha A5 desenhada em pixels, 12 por mm."""
    k=12;h,w=210*k,148*k;a=np.ones((h,w,4),"f4");a[...,:3]=lin("#f7f5fb")[:3];ink=np.array(lin("#7a66bd")[:3],"f4")
    def line(y0,y1,x0,x1):a[int(y0*k):int(y1*k),int(x0*k):int(x1*k),:3]=ink
    # Pauta mais larga que a de verdade: no tamanho do card, a de 5 mm vira cinza.
    if ruling=="lines":
        for i in range(20):line(20+i*9,20.6+i*9,8,140)
    if ruling=="grid":
        for i in range(28):line(10+i*7,10.45+i*7,11,137.45)
        for i in range(19):line(10,199.45,11+i*7,11.45+i*7)
    if ruling=="dots":
        yy,xx=np.mgrid[0:h,0:w]/k;a[(((xx-11+3.5)%7-3.5)**2+((yy-10+3.5)%7-3.5)**2<.75**2)&(xx>9)&(xx<139)&(yy>8)&(yy<202)]=(*ink,1)
    im=bpy.data.images.new("f",w,h,float_buffer=True);im.colorspace_settings.name="Linear Rec.709";im.pixels.foreach_set(a[::-1].ravel());m,t,b=mat("f");i=N(t,"ShaderNodeTexImage",image=im);t.links.new(i.outputs[0],b.inputs["Base Color"]);b.inputs["Roughness"].default_value=.75;return m
def leaf(M,m,lift=0):
    """Folha que se ergue de leve no canto."""
    n=24;vs=[];uv=[]
    for j in range(n+1):
        for i in range(n+1):u,v=i/n,j/n;q=max(0,u-.45)*max(0,.6-v)*3;vs.append((u*1.48-.74,v*2.1-1.05,lift*q*q));uv.append((u,v))
    fs=[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(n) for i in range(n)];me=bpy.data.meshes.new("l");me.from_pydata(vs,[],fs);L=me.uv_layers.new()
    for p in me.polygons:
        p.use_smooth=True
        for li in p.loop_indices:L.data[li].uv=uv[me.loops[li].vertex_index]
    me.materials.append(m);o=bpy.data.objects.new("l",me);S.collection.objects.link(o);o.matrix_world=M;so=o.modifiers.new("s","SOLIDIFY");so.thickness=.006
def book(M,ruling):
    cover=paint("#5b34d6",.42);box((1.6,2.2,.03),M@Matrix.Translation((.02,0,-.15)),cover,.01)
    for i in range(9):box((1.48,2.1,.011),M@Matrix.Translation((0,0,-.128+i*.0135)),paint("#efebf7",.8),.002)
    leaf(M,page(ruling),.55)
    wire=paint("#d8d4e6",.22,1)
    for i in range(24):
        y=-.98+i*1.96/23;bpy.ops.mesh.primitive_torus_add(major_radius=.115,minor_radius=.011,major_segments=36,minor_segments=8);o=bpy.context.object;o.data.materials.append(wire);o.matrix_world=M@Matrix.Translation((-.74,y,-.07))@Matrix.Rotation(math.radians(90),4,"X")@Matrix.Diagonal((1,1,1,1));[setattr(p,"use_smooth",True) for p in o.data.polygons]
def caderno(ruling):
    reset(1200,900,True);book(Matrix.Rotation(math.radians(24),4,"Z"),ruling);tg=Vector((0,0,0));look(tg,0,math.radians(47),8);frame();lamps(tg,0,1.5,.22);S.view_settings.exposure=.12;save("caderno-"+ruling)
def cadernos():
    reset(1200,1000,True);R=lambda a:Matrix.Rotation(math.radians(a),4,"Z")
    for i,r in enumerate(("dots","lines")):M=Matrix.Translation((.62+i*.0,.18,-.42+i*.2))@R(-34+i*18);box((1.48,2.1,.05),M@Matrix.Translation((0,0,-.03)),paint("#efebf7",.8),.006);leaf(M,page(r),.4)
    book(Matrix.Translation((-.1,0,.1))@R(14),"grid");tg=Vector((.2,0,0));look(tg,0,math.radians(50),8);frame();lamps(tg,0,1.7,.22);S.view_settings.exposure=.12;save("caderno")
# ---- QR ----
def qr(kindof):
    reset(1200,900,True);rows=[l[4:-4] for l in subprocess.run(["qrencode","-t","ASCII","-m","2","-l","M","https://vortex3d.com.br"],capture_output=True,text=True).stdout.split("\n")[2:-3]]
    n=len(rows);U=Matrix.Rotation(math.radians(90),4,"X");slab([rrect(2.2,2.2,.2)],0,.12,paint("#f6f4fa",.4),U);s=1.76/n;m=paint("#15121d",.45)
    for y,l in enumerate(rows):
        x=0
        while x<n:
            if l[x*2]!="#":x+=1;continue
            e=x
            while e<n and l[e*2]=="#":e+=1
            box(((e-x)*s+.002,s+.002,.05),U@Matrix.Translation(((x+e)/2*s-.88,.88-(y+.5)*s,.135)),m,.003);x=e
    p=paint("#7548f5",.32);w=paint("#ffffff",.4);E=Matrix.Translation((1.02,-.62,-.62))@Matrix.Rotation(math.radians(-14),4,"Z")@U
    if kindof=="wifi":
        for r in(.34,.62,.9):slab([arc(0,-.5,r+.075,45,135)+arc(0,-.5,r-.075,45,135)[::-1]],0,.2,p,E,.03)
        slab([arc(0,-.42,.13)],0,.2,p,E,.03)
    if kindof=="pix":
        slab([arc(0,0,.62)],0,.18,p,E,.03);slab([arc(0,0,.5),arc(0,0,.46)],.16,.21,w,E,.008);f=bpy.data.curves.new("t","FONT");f.body="R$";f.size=.52;f.extrude=.03;f.bevel_depth=.008;f.align_x="CENTER";f.align_y="CENTER"
        if os.path.exists(D+"/letra.ttf"):f.font=bpy.data.fonts.load(D+"/letra.ttf")
        f.materials.append(w);solid(bpy.data.objects.new("t",f),E@Matrix.Translation((0,0,.2)))
    if kindof=="whatsapp":
        b=arc(0,.04,.6,-118,212);slab([b+[(-.6,-.62)]],0,.18,p,E,.03)
        for x in(-.25,0,.25):slab([arc(x,.04,.075)],.16,.23,w,E,.015)
    if kindof=="link":
        for sx,tilt in((-1,-28),(1,32)):
            c=bpy.data.curves.new("e","CURVE");c.dimensions="3D";c.bevel_depth=.085;c.bevel_resolution=8;q=c.splines.new("POLY");pts=[(math.copysign(.17,math.cos(a))+.22*math.cos(a),.22*math.sin(a)) for a in(i*math.tau/64+.001 for i in range(64))];q.points.add(63);q.use_cyclic_u=True
            for a,(x,y) in zip(q.points,pts):a.co=(x,y,0,1)
            c.materials.append(p);solid(bpy.data.objects.new("e",c),E@Matrix.Translation((0,0,.12))@Matrix.Rotation(math.radians(38),4,"Z")@Matrix.Translation((sx*.25,0,0))@Matrix.Rotation(math.radians(tilt),4,"X"))
    az=math.radians(-24);tg=Vector((.1,0,-.05));look(tg,az,math.radians(13),9);frame();lamps(tg,az,1.6);S.view_settings.exposure=0;save("qr-"+kindof)
# ---- Créditos ----
def coin(M,hue):
    """Moeda deitada, raio 1: serrilha na borda, aro e o redemoinho da marca em relevo."""
    edge=[((1+.018*(i%4<2))*math.cos(a),(1+.018*(i%4<2))*math.sin(a)) for i in range(288) for a in(math.tau*i/288,)]
    slab([edge],0,.2,paint(hue,.34),M,.022);w=paint("#f4f0ff",.42);slab([arc(0,0,.86),arc(0,0,.79)],.19,.225,w,M,.008)
    for k in range(3):
        side=lambda d:[((.1+.5*t)*math.cos(a)+d*(1.02-t)*math.cos(a+1.2),(.1+.5*t)*math.sin(a)+d*(1.02-t)*math.sin(a+1.2)) for t in(i/40 for i in range(41)) for a in(k*math.tau/3+t*3.1,)]
        slab([side(.15)+side(-.15)[::-1]],.19,.225,w,M,.006)
def creditos(total):
    """O número de moedas na imagem é o do pacote: uma apoiada na frente, o resto em pilhas de até dez."""
    reset(1200,900,True);random.seed(total);PLACES={10:[(0,0)],30:[(-1.12,.1),(1.12,.25),(0,2.05)],80:[(-2.2,.1),(0,.45),(2.2,.1),(-1.1,2.2),(1.1,2.2),(-2.2,4.1),(0,4.1),(2.2,4.1)]}[total]
    left=total-1
    for i,(x,y) in enumerate(PLACES):
        n=min(10,left);left-=n
        for k in range(n):coin(Matrix.Translation((x+random.uniform(-.05,.05),y+random.uniform(-.05,.05),k*.2))@Matrix.Rotation(random.uniform(0,6),4,"Z"),"#a88bff" if (k*7+i*3)%10==4 else "#7548f5")
    coin(Matrix.Translation((.62 if total==10 else .1,-1.62 if total!=80 else -1.45,.93))@Matrix.Rotation(math.radians(12),4,"Z")@Matrix.Rotation(math.radians(68),4,"X"),"#7548f5")
    az=math.radians(-20);tg=Vector((0,.4 if total==10 else 1,1));look(tg,az,math.radians(20),20);frame();lamps(tg,az,2.2 if total==10 else 3.2,.8);S.view_settings.exposure=.1;save(f"creditos-{total}")
# ---- Planos ----
def spool(M,hue):
    """Bobina deitada, raio 1 e altura .72. Os vãos das abas são o redemoinho da marca."""
    def blade(a0):
        side=lambda sg,t:(.36+.46*t,a0+t*1.05+sg*(.1+.24*t));path=[side(1,i/24) for i in range(25)]+[(.82,a0+1.05+.34-.68*i/12) for i in range(1,12)]+[side(-1,1-i/24) for i in range(25)]
        return [(r*math.cos(a),r*math.sin(a)) for r,a in path]
    f=paint("#efeaff",.38)
    for z in(0,.64):slab([arc(0,0,1),arc(0,0,.2)]+[blade(k*math.tau/6) for k in range(6)],z,z+.08,f,M,.014)
    slab([arc(0,0,.3),arc(0,0,.2)],.05,.67,f,M,.004)
    p=paint(hue,.3);slab([arc(0,0,.8),arc(0,0,.34)],.09,.63,p,M,.004)
    for k in range(9):
        c=bpy.data.curves.new("f","CURVE");c.dimensions="3D";c.bevel_depth=.034;c.bevel_resolution=4;q=c.splines.new("POLY");pts=arc(0,0,.86-.012*(k%2),n=160)[:160];q.points.add(159);q.use_cyclic_u=True
        for a,(x,y) in zip(q.points,pts):a.co=(x,y,0,1)
        c.materials.append(p);solid(bpy.data.objects.new("f",c),M@Matrix.Translation((0,0,.115+k*.0612)))
def plano(name):
    """Quanto maior o plano, mais bobinas."""
    reset(1200,900,True);random.seed(name);P,L=("#7548f5","#a88bff")
    stacks,front={"camada":([],(0,0,18)),"bobina":([(.72,1.15,[L])],(-.2,-.3,14)),"atelie":([(-.55,1,[P,L,P])],(.75,-.95,16)),"fabrica":([(-1.75,.9,[P,P,L]),(1.7,1.15,[L,P,P]),(-.05,1.95,[P,L,P,P])],(.15,-.95,14))}[name]
    if name=="bobina":spool(Matrix.Translation((1.35,.8,1))@Matrix.Rotation(math.radians(-34),4,"Z")@Matrix.Rotation(math.radians(90),4,"X")@Matrix.Translation((0,0,-.36)),L)
    else:
        for x,y,pile in stacks:
            for k,h in enumerate(pile):spool(Matrix.Translation((x+random.uniform(-.05,.05),y+random.uniform(-.05,.05),k*.725))@Matrix.Rotation(random.uniform(0,6),4,"Z"),h)
    x,y,turn=front;spool(Matrix.Translation((x,y,1))@Matrix.Rotation(math.radians(turn),4,"Z")@Matrix.Rotation(math.radians(90),4,"X")@Matrix.Translation((0,0,-.36)),P)
    az=math.radians(-22);tg=Vector((0,.6 if stacks else 0,1));look(tg,az,math.radians(17),18);frame();lamps(tg,az,{"camada":1.5,"bobina":1.8,"atelie":2.1,"fabrica":2.9}[name],.8);S.view_settings.exposure=-.1;save("plano-"+name)
# ---- Oficina ----
UP=Matrix.Rotation(math.radians(90),4,"X");T=lambda *p:Matrix.Translation(p);Rz=lambda a:Matrix.Rotation(math.radians(a),4,"Z")
def words(text,size,m,M,deep=.03,align="CENTER"):
    f=bpy.data.curves.new("t","FONT");f.body=text;f.size=size;f.extrude=deep;f.bevel_depth=.006 if size>.5 else 0;f.align_x=align;f.align_y="CENTER";f.font=bpy.data.fonts.load(next(p for p in(D+"/Poppins-Bold.ttf",D+"/../../apps/web/public/fonts/oficina/Poppins-Bold.ttf") if os.path.exists(p)),check_existing=True);f.materials.append(m);return solid(bpy.data.objects.new("t",f),M)
def lathe(profile,m,M=Matrix(),n=128,wave=None):
    """Gira o perfil (raio, altura). `wave` muda o raio conforme o ângulo e a altura."""
    vs=[];k=len(profile)
    for i in range(n):
        a=math.tau*i/n
        for r,z in profile:q=r*(wave(a,z) if wave and r>.02 else 1);vs.append((q*math.cos(a),q*math.sin(a),z))
    fs=[(i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+j+1,i*k+j+1) for i in range(n) for j in range(k-1)];me=bpy.data.meshes.new("v");me.from_pydata(vs,[],fs);me.polygons.foreach_set("use_smooth",np.ones(len(fs),bool));me.set_sharp_from_angle(angle=math.radians(40));me.materials.append(m);o=bpy.data.objects.new("v",me);S.collection.objects.link(o);o.matrix_world=M;return o
def shot(name,tg,az,el,dist,rad,rim=.8,exp=0):
    a=math.radians(az);tg=Vector(tg);look(tg,a,math.radians(el),dist);frame();lamps(tg,a,rad,rim);S.view_settings.exposure=exp;save(name)
def logo3d():
    """O mesmo desenho da imagem do vetor, já impresso: cada cor numa altura."""
    M=Rz(-6)@UP;slab([arc(0,0,1.12)],0,.2,paint("#efeaff",.4),M,.03)
    for q,(c,r) in enumerate([(BG,[arc(0,0,1)]),(SUN,[arc(.4,.44,.27)]),(FAR,[hill(FARP)]),(NEAR,[hill(NEARP)]),(SNOW,[CAP])]):slab(r,.16,.27+q*.075,paint(c,.34),M,.014)
    shot("logo-3d",(0,-.2,0),-31,15,9,1.5,.7,.05)
def picture():
    """Uma paisagem em tons de luz, para a foto acesa."""
    h,w=600,760;y,x=np.mgrid[0:h,0:w];u=x/w;v=1-y/h;tone=.2+.2*v+.5*np.exp(-((u-.66)**2+(v-.7)**2)*16);tone[(u-.66)**2*(w/h)**2+(v-.7)**2<.0105]=1
    wave=lambda s,n:sum(math.sin(s*7.3+k*1.7)*0+np.sin(u*(5+k*6.1)+s*3.1+k)*(.5**k) for k in range(n))
    for s,base,amp,t in((1,.5,.1,.5),(2.2,.36,.085,.27),(3.7,.2,.07,.09)):tone=np.where(v<base+amp*wave(s,5),t+.1*np.clip(v/base,0,1)**3,tone)
    a=np.ones((h,w,4),"f4");a[...,0]=tone**1.05;a[...,1]=tone**1.75*.72;a[...,2]=tone**2.9*.36
    im=bpy.data.images.new("p",w,h,float_buffer=True);im.colorspace_settings.name="Linear Rec.709";im.pixels.foreach_set(a[::-1].ravel());m,t,b=mat("p");i=N(t,"ShaderNodeTexImage",image=im);t.links.new(i.outputs[0],b.inputs["Emission Color"]);b.inputs["Emission Strength"].default_value=1.5;b.inputs["Base Color"].default_value=lin("#3a2c22");b.inputs["Roughness"].default_value=.7;return m
def fotoqueacende():
    R=2.1;half=math.radians(33);n=60
    def bend(a0,a1,z0,z1,r,m,uv):
        vs=[(r*math.sin(a0+(a1-a0)*i/n),r-r*math.cos(a0+(a1-a0)*i/n),z) for z in(z0,z1) for i in range(n+1)];me=bpy.data.meshes.new("b");me.from_pydata(vs,[],[(i,i+1,n+2+i,n+1+i) for i in range(n)]);L=me.uv_layers.new()
        for p in me.polygons:
            p.use_smooth=True
            for li in p.loop_indices:k=me.loops[li].vertex_index;L.data[li].uv=((k%(n+1))/n,k//(n+1))
        me.materials.append(m);o=bpy.data.objects.new("b",me);S.collection.objects.link(o)
        if not uv:q=o.modifiers.new("s","SOLIDIFY");q.thickness=.12;q.offset=0;q=o.modifiers.new("b","BEVEL");q.width=.02;q.segments=3
        o.matrix_world=Matrix.Translation((0,-.075 if uv else 0,0))
    bend(-half*1.08,half*1.08,.12,2.1,R,paint("#b79a7c",.6),0);bend(-half,half,.2,2.02,R,picture(),1)
    slab([arc(0,.45,1.32)],0,.13,paint("#5b34d6",.36),T(0,0,0),.03);box((.5,.3,.34),T(0,.75,.3),paint("#2a1f52",.4),.05);area((0,1.1,1.1),(0,0,1.1),1.2,26,(1,.72,.4))
    shot("foto-que-acende",(0,.2,1),-24,14,10,1.7,.8,-.1)
def gaveta():
    W,L,H=4.2,3.1,.78;dark=paint("#3a2f66",.4);slab([rrect(W+.24,L+.24,.16),rrect(W,L,.06)],0,H,dark,T(0,0,0),.02);slab([rrect(W+.2,L+.2,.14)],-.06,.05,dark,T(0,0,0),.01)
    slab([rrect(1.15,.15,.07)],H*.4,H*.56,paint("#d8d4e6",.22,1),T(0,-L/2-.24,0),.03)
    for x in(-.48,.48):box((.1,.2,.1),T(x,-L/2-.17,H*.48),paint("#d8d4e6",.22,1),.02)
    c=W/6;tone={0:"#a88bff",1:"#7548f5",2:"#c9b8ff"}
    for x,y,w,d,k,div in((0,0,1,4,0,1),(1,2,2,2,1,1),(3,3,3,1,2,3),(1,0,3,1,0,3),(1,1,1,1,2,1),(2,1,2,1,1,2),(3,2,1,1,0,1),(4,1,2,2,0,1),(4,0,1,1,1,1),(5,0,1,1,2,1)):
        e=L/4;w1,d1=w*c-.05,d*e-.05;M=T(-W/2+(x+w/2)*c,-L/2+(y+d/2)*e,.08);p=paint(tone[k],.36);slab([rrect(w1,d1,.09),rrect(w1-.1,d1-.1,.05)],0,.58,p,M,.012);slab([rrect(w1-.02,d1-.02,.08)],0,.07,p,M,.008)
        for i in range(1,div):box((.045,d1-.06,.5),M@T(-w1/2+w1*i/div,0,.27),p,.008)
    random.seed(4);metal=paint("#dcd8ea",.25,1)
    for x0,y0,n,r in((-.55,.72,8,.075),(1.75,-.4,9,.07)):
        for i in range(n):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=32,ring_count=16,location=(x0+random.uniform(-.42,.42),y0+random.uniform(-.42,.42),.15+r));o=bpy.context.object;o.data.materials.append(paint("#ffffff",.3) if i%3 else paint("#ffb547",.35));o.data.polygons.foreach_set("use_smooth",np.ones(len(o.data.polygons),bool))
    for i in range(5):
        M=T(-1.75+random.uniform(-.06,.06),-1.0+i*.45,.24)@Rz(90+random.uniform(-9,9))@Matrix.Rotation(math.radians(90),4,"Y");slab([arc(0,0,.05)],-.32,.3,metal,M,.006);slab([arc(0,0,.105,n=6)],.29,.38,metal,M,.01)
    shot("gaveta",(0,0,.3),-27,47,14,2.3,.7,.08)
VASE=[(.02,0),(.5,0),(.56,.03)]+[(.56+.42*math.sin(t*2.35)**1.3*(1-.18*t),.03+2.3*t) for t in(i/70 for i in range(1,71))]
VASE=VASE+[(VASE[-1][0]-.05,2.35)]+[(r-.1,z) for r,z in VASE[:2:-1] if z>.12]+[(.02,.12)]
twist=lambda a,z:1+.085*math.cos(7*(a+z*.55))
def raiox():
    """Embaixo a peça; em cima, o que o raio-x enxerga dela."""
    cut=1.18;o=lathe(VASE,paint("#7548f5",.32),n=280,wave=twist);bpy.context.view_layer.update();bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,cut),plane_no=(0,0,1),clear_outer=True);bm.to_mesh(o.data);bm.free()
    outer=[p for p in VASE[:73]][2::4];w=lathe(outer,paint("#cbbcff",.4,glow=.55),n=56,wave=twist);bm=bmesh.new();bm.from_mesh(w.data);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,cut),plane_no=(0,0,1),clear_inner=True);bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.to_mesh(w.data);bm.free();q=w.modifiers.new("w","WIREFRAME");q.thickness=.016;q.use_replace=True
    slab([rrect(2.5,2.5,.2),rrect(2.38,2.38,.14)],cut-.02,cut+.02,paint("#b9a0ff",.4,glow=5),T(0,0,0),.006)
    m,t,b=mat("g");b.inputs["Base Color"].default_value=lin("#a88bff");b.inputs["Alpha"].default_value=.16;b.inputs["Roughness"].default_value=.3;slab([rrect(2.38,2.38,.14)],cut-.004,cut+.004,m,T(0,0,0),.001)
    shot("raio-x",(0,0,1.15),-28,17,11,1.9,.8,-.05)
def cortar():
    # Meio coração, sem as pontas finas do meio: elas quebrariam na impressão e no chanfro.
    side=[p for p in((.074*16*math.sin(a)**3,.074*(13*math.cos(a)-5*math.cos(2*a)-2*math.cos(3*a)-math.cos(4*a))) for a in(math.pi*i/160 for i in range(161))) if p[0]>.07];side=[(0,side[0][1]-.06)]+side+[(0,side[-1][1])]
    P,L=paint("#7548f5",.32),paint("#a88bff",.34);hole=paint("#1c1338",.7);pin=paint("#ffffff",.36);gap=.52
    for sg,m in((-1,P),(1,L)):
        ring=[(sg*x,y) for x,y in side];M=T(sg*gap,0,0)@UP;slab([ring],-.36,.36,m,M,.035)
        for z in(-.62,.02):
            slab([arc(0,0,.125)],-.004,.012,hole,T(sg*(gap-.0),0,z)@Matrix.Rotation(math.radians(-90*sg),4,"Y"),.001)
    for z in(-.62,.02):slab([arc(0,0,.1)],-.3,.3,pin,T(0,0,z)@Matrix.Rotation(math.radians(90),4,"Y"),.03)
    shot("cortar",(0,0,-.1),-34,14,11,1.7,.8,.02)
def pintar():
    """Metade da peça já com tinta e o pincel no meio do traço."""
    p=paint("#f3f0fa",.36);t=p.node_tree;b=next(n for n in t.nodes if n.type=="BSDF_PRINCIPLED");x=N(t,"ShaderNodeSeparateXYZ");t.links.new(N(t,"ShaderNodeTexCoord").outputs["Object"],x.inputs[0])
    turn=math_(t,"ARCTAN2",x.outputs[1],x.outputs[0]);wavy=math_(t,"MULTIPLY",math_(t,"SINE",math_(t,"MULTIPLY",turn,3)),.13);edge=math_(t,"ADD",x.outputs[2],wavy)
    r=N(t,"ShaderNodeValToRGB");r.color_ramp.interpolation="CONSTANT";r.color_ramp.elements[0].color=lin("#7548f5");r.color_ramp.elements[1].color=lin("#f3f0fa");r.color_ramp.elements[1].position=.5;t.links.new(math_(t,"DIVIDE",edge,2.5),r.inputs[0]);t.links.new(r.outputs[0],b.inputs["Base Color"])
    lathe(VASE,p,n=280,wave=twist)
    M=T(.5,-1.04,1.2)@Rz(24)@Matrix.Rotation(math.radians(62),4,"X")@Matrix.Rotation(math.radians(20),4,"Y")
    hair=[(.0,-.02)]+[(.15*math.sin(q/20*math.pi*.5)**.8+.035*math.sin(q/20*math.pi),.5*q/20) for q in range(1,21)]
    lathe(hair,paint("#7548f5",.5),M,wave=lambda a,z:1+.03*math.cos(26*a))
    lathe([(.0,.46),(.155,.46),(.165,.5),(.165,.56),(.15,.58),(.15,.7),(.162,.72),(.162,.78),(.15,.8),(.135,1),(0,1)],paint("#d8d4e6",.2,1),M)
    lathe([(0,.96),(.13,.96)]+[(.13+.055*math.sin(q/24*math.pi)-.075*(q/24)**2,.98+1.75*q/24) for q in range(1,25)]+[(.03,2.76),(0,2.77)],paint("#c9b8ff",.28),M)
    shot("pintar",(0,-.3,1.15),-20,14,11,1.8,.8,.02)
def separarcores():
    """Uma peça de três cores, aberta: cada cor é uma parte e tem o seu lugar na outra."""
    star=lambda r,k=.52:[(q*math.cos(a),q*math.sin(a)) for i in range(10) for q,a in((r if i%2==0 else r*k,math.pi/2+i*math.pi/5),)]
    M=UP;P,L,W=paint("#7548f5",.32),paint("#a88bff",.34),paint("#f6f3fd",.36);deep=paint("#3a1fa0",.5)
    slab([arc(0,0,1.32)],-1.3,-1.02,L,M,.04);slab([arc(0,0,.98)],-1.03,-.9,L,M,.02)
    slab([arc(0,0,1.32),arc(0,0,1.02)],-.2,.2,P,M,.03);slab([arc(0,0,1.05),star(.76)],-.12,.12,P,M,.02);slab([star(.79)],-.14,-.05,deep,M,.002)
    slab([star(.73)],.95,1.25,W,M,.035)
    shot("separar-cores",(0,0,0),-48,16,12,2,.8,.02)
def quantocobrar():
    tag=[(-1.25,-.72),(.62,-.72),(1.3,0),(.62,.72),(-1.25,.72)];rounded=[]
    for i,(x,y) in enumerate(tag):
        a,b=Vector(tag[i-1])-Vector((x,y)),Vector(tag[(i+1)%5])-Vector((x,y));a,b=a.normalized()*.2,b.normalized()*.2
        for k in range(9):t=k/8;p=(1-t)**2*(Vector((x,y))+a)+2*t*(1-t)*Vector((x,y))+t*t*(Vector((x,y))+b);rounded.append((p.x,p.y))
    M=T(.1,-.35,1.12)@Rz(8)@Matrix.Rotation(math.radians(-14),4,"Y")@UP;slab([rounded,arc(.82,0,.13)],0,.17,paint("#7548f5",.32),M,.03);slab([arc(.82,0,.2),arc(.82,0,.135)],.15,.2,paint("#ffffff",.36),M,.01)
    words("R$",.92,paint("#ffffff",.36),M@T(-.42,-.03,.18),.035)
    random.seed(9)
    for x,y,n in((-1.45,.85,4),(.55,1.15,7),(1.75,.45,3)):
        for k in range(n):coin(T(x+random.uniform(-.03,.03),y+random.uniform(-.03,.03),k*.15)@Rz(random.uniform(0,360))@Matrix.Scale(.75,4),"#a88bff" if (k+n)%3==1 else "#7548f5")
    shot("quanto-cobrar",(0,.3,.9),-22,17,13,2.1,.8,.05)
def quantoresta():
    slab([rrect(2.7,2.5,.35)],0,.34,paint("#efeaff",.4),T(0,0,0),.05);slab([arc(0,.2,1.08)],.33,.44,paint("#c9b8ff",.3),T(0,0,0),.03)
    F=T(0,-1.245,.17)@UP;slab([rrect(1.5,.27,.08)],0,.025,paint("#17131f",.25),F,.006);words("410 g",.23,paint("#c9b8ff",.4,glow=2.2),F@T(0,0,.03),.002)
    spool(T(0,.2,.44)@Rz(20),"#7548f5");shot("quanto-resta",(0,0,.6),-25,24,12,1.8,.8,0)
def etiqueta():
    spool(T(.35,.5,1)@Rz(20)@UP@T(0,0,-.36),"#7548f5");w=paint("#f8f6fc",.42);d=paint("#15121d",.45);M=T(-.35,-.85,.72)@Rz(-12)@Matrix.Rotation(math.radians(-9),4,"X")@UP
    slab([rrect(2.3,1.26,.12)],0,.07,w,M,.012);slab([[(-1.03,-.62)]+[(-.86,-.62),(-.86,.62)]+[(-1.03,.62)]+[(-1.14,.51),(-1.14,-.51)]],.06,.085,paint("#7548f5",.34),M,.004)
    words("PLA",.44,d,M@T(-.7,.33,.075),.008,"LEFT");words("Roxo",.2,d,M@T(-.69,-.02,.075),.008,"LEFT");words("220°  65°",.17,d,M@T(-.69,-.41,.075),.008,"LEFT")
    rows=[l[4:-4] for l in subprocess.run(["qrencode","-t","ASCII","-m","2","-l","L","https://vortex3d.com.br/rolo"],capture_output=True,text=True).stdout.split("\n")[2:-3]];n=len(rows);s=.88/n
    for y,l in enumerate(rows):
        x=0
        while x<n:
            if l[x*2]!="#":x+=1;continue
            e=x
            while e<n and l[e*2]=="#":e+=1
            box(((e-x)*s+.002,s+.002,.02),M@T(.58+(x+e)/2*s-.44,.44-(y+.5)*s,.078),d,.001);x=e
    shot("etiqueta",(0,0,.9),-14,14,11,1.8,.8,.02)
OFICINA={"logo-3d":logo3d,"foto-que-acende":fotoqueacende,"gaveta":gaveta,"raio-x":raiox,"cortar":cortar,"pintar":pintar,"separar-cores":separarcores,"quanto-cobrar":quantocobrar,"quanto-resta":quantoresta,"etiqueta":etiqueta}
os.makedirs(D+"/cenas",exist_ok=True)
for s in SCENES:
    if s in OFICINA:reset(1200,900,True);OFICINA[s]()
    elif s in("estante","vetor"):globals()[s]()
    elif s=="escola":escola()
    elif s=="turma":turma()
    elif s=="pascoa":pascoa()
    elif s=="maes":maes()
    elif s=="namorados":namorados()
    elif s=="caderno":cadernos()
    elif s.startswith("caderno-"):caderno(s[8:])
    elif s.startswith("qr-"):qr(s[3:])
    elif s.startswith("creditos-"):creditos(int(s[9:]))
    elif s.startswith("plano-"):plano(s[6:])
