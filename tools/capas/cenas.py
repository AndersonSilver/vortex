# blender -b -P cenas.py -- [cenas, por vírgula] [res%] [amostras]
# Imagens das telas Oficina, Estante e Créditos, em cenas/. Cenas: estante, atelie (fundo da página inicial), vetor, caderno, caderno-(grid|dots|lines|blank),
# qr-(link|wifi|pix|whatsapp), creditos-(10|30|80), plano-(camada|bobina|atelie|fabrica). A da estante e a do ateliê usam as peças que `exportar.cjs` deixou em mesh/. Precisa do `qrencode`.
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
# ---- Ateliê (fundo da página inicial) ----
def printer(x,y,z,turn,job,hue,power,at=.5):
    """Impressora fechada, acesa por dentro, com uma peça na mesa."""
    M=Matrix.Translation((x,y,z))@Matrix.Rotation(math.radians(turn),4,"Z");W_,H,T=2.9,3.1,.2;k=paint("#17151f",.35);dk=paint("#0c0b12",.6);T3=lambda *p:M@Matrix.Translation(p)
    for sx in(-1,1):
        for sy in(-1,1):box((T,T,H),T3(sx*(W_-T)/2,sy*(W_-T)/2,H/2),k,.05)
        box((.05,W_-T,H-.3),T3(sx*(W_/2-.06),0,H/2),dk,.01)
    for zz,h in((.18,.36),(H-.14,.28)):box((W_,W_,h),T3(0,0,zz),k,.06)
    box((W_-T,.05,H-.4),T3(0,W_/2-.06,H/2),paint("#2b2444",.7),.01)
    box((W_-.5,W_-.5,.07),T3(0,0,.72),paint("#3a3352",.4),.02)
    v=np.fromfile(f"{D}/mesh/{job[0]}.bin","<f4").reshape(-1,3);tall=float(v[:,1].max()-v[:,1].min());big=job[1]/tall;zt=.76+job[1]+.03
    box((W_-.3,.1,.1),T3(0,0,zt+.5),paint("#b9b6c8",.25,1),.02);box((.42,.36,.5),T3(at-.5,-.05,zt+.42),paint("#eceaf6",.35),.05);box((.12,.12,.16),T3(at-.5,-.05,zt+.1),paint("#c9a25a",.3,1),.02)
    if job[0]:
        cs={q["color"] for q in json.load(open(f"{D}/mesh/{job[0]}.json"))["meta"]};model(job[0],T3(0,0,.76)@Matrix.Rotation(math.radians(job[2]),4,"Z")@Matrix.Scale(big,4),{c:job[3] for c in cs} if job[3] else {})
    # Barra de luz no teto e nas laterais, e a telinha na frente.
    for sx in(-1,1):box((.05,.05,H-1),T3(sx*(W_/2-.26),-W_/2+.3,H/2+.05),paint(hue,glow=9*power),.01)
    box((W_-.7,.06,.05),T3(0,-W_/2+.35,H-.32),paint(hue,glow=12*power),.01)
    a=area(M@Vector((0,-.3,H-.4)),M@Vector((0,0,.7)),1.6,130*power,lin(hue)[:3]);a.data.color=tuple(.45+.55*c for c in lin(hue)[:3])
    box((.62,.03,.2),T3(W_/2-.6,-W_/2-.01,.2),paint("#8f7bff",glow=3*power),.01);box((.07,.03,.07),T3(-W_/2+.35,-W_/2-.01,.2),paint("#c4a8ff",glow=6),.01)
def atelie():
    reset(2560,1300,False);bg=wt.nodes["Background"];bg.inputs[0].default_value=(.2,.13,.5,1);bg.inputs[1].default_value=.07
    plane(80,Matrix.Translation((0,9.6,0))@Matrix.Rotation(math.radians(90),4,"X"),plaster("#2c2350"))
    # Bancada da frente, onde a peça pisa.
    m,t,b=mat("mesa");desk=None;b.inputs["Base Color"].default_value=lin("#1b1530");b.inputs["Roughness"].default_value=.3;b.inputs["Coat Weight"].default_value=.5;b.inputs["Coat Roughness"].default_value=.12;desk=box((60,12,.3),Matrix.Translation((0,-3.6,-.15)),m,.05)
    # Bancada do fundo com as impressoras.
    box((60,3.6,.22),Matrix.Translation((0,7.3,-.35)),wood("walnut_veneer",.4,(.7,.4)),.03);BZ=-.24
    V,L,B=("#8a5cff","#b79cff","#6f5cff")
    JOBS=[("vaso-origami",1.3,20,"#a88bff"),("vaso-drusa",1.15,20,"#7548f5"),("vaso-redemoinho",1.35,0,"#d9ccff"),("vaso-babado",1.1,0,"#e58fd0"),("vaso-origami",1.3,50,"#7548f5"),("trofeu",1.35,12,"#c9b8ff"),("vaso-redemoinho",1.35,40,"#a88bff"),("vaso-drusa",1.15,70,"#d9ccff")]
    for i in range(8):
        x=-13.5+i*3.75;g=max(0,min(1,(x+9)/11));printer(x,7.3,BZ,random.Random(i).uniform(-2,2),JOBS[i],(V,B,V,L)[i%4],.22+.62*g,(.45,.6,.4,.55)[i%4])
    # Prateleira de bobinas com a fita de LED embaixo.
    random.seed(8);bd=wood("walnut_veneer",.4,(.75,.5));HUES=["#7548f5","#a88bff","#efeaff","#3a2a8c","#5b34e0","#cdbcff","#d58be0","#4b3bd6","#1d1930","#7548f5"]
    for r,z in enumerate((3.75,6.0)):
        box((60,1.5,.12),Matrix.Translation((0,8.75,z)),bd,.02);box((60,.05,.04),Matrix.Translation((0,8.1,z-.1)),paint("#a07bff",glow=5),.005)
        for i in range(-20,18):
            x=i*.98+random.uniform(-.03,.03)+r*.3
            if random.random()<.1:continue
            spool(Matrix.Translation((x,8.75,z+.06+.78))@Matrix.Rotation(math.radians(90+random.uniform(-5,5)),4,"Z")@Matrix.Rotation(math.radians(90),4,"X")@Matrix.Scale(.78,4)@Matrix.Translation((0,0,-.36)),random.choice(HUES))
        for x in range(-18,17,4):area((x,7.6,z+2),(x,8.8,z+.7),1.4,20*max(.25,min(1,(x+9)/11)),(.62,.45,1))
    # Contraluz e luz de cima sobre a bancada, no lugar da peça.
    PX=3.05
    # Tudo o que fica atrás gira em volta da câmera, para a fileira fugir na diagonal.
    turn=Matrix.Translation((PX,7.3,0))@Matrix.Rotation(math.radians(-24),4,"Z")@Matrix.Translation((-PX,-7.3,0))
    bpy.context.view_layer.update()
    for o in S.collection.objects:
        if o is not cam and o.name!=desk.name:o.matrix_world=turn@o.matrix_world
    area((PX,3.2,7),(PX,-.4,0),1.6,900,(.66,.48,1));area((PX-1.5,-4,7),(PX,0,0),2.5,140,(1,.9,.97))
    tg=Vector((0,0,2.02));look(tg,0,.075,17);cam.data.lens=36/(14.2/17);cam.data.dof.use_dof=True;cam.data.dof.focus_distance=17;cam.data.dof.aperture_fstop=.075
    S.view_settings.exposure=.0;save("atelie")
os.makedirs(D+"/cenas",exist_ok=True)
for s in SCENES:
    if s in("estante","vetor","atelie"):globals()[s]()
    elif s=="caderno":cadernos()
    elif s.startswith("caderno-"):caderno(s[8:])
    elif s.startswith("qr-"):qr(s[3:])
    elif s.startswith("creditos-"):creditos(int(s[9:]))
    elif s.startswith("plano-"):plano(s[6:])
