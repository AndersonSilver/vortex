# blender -b -P render.py -- [slugs|k/n] [res%] [amostras] [solta]
# Com "solta", a peça sai sem cenário, de frente e com fundo transparente, em soltas/.
import bpy,sys,json,os,math,random
import numpy as np
from mathutils import Matrix,Vector
D=os.path.dirname(os.path.abspath(__file__));A=D+"/assets/"
arg=sys.argv[sys.argv.index("--")+1:];sel=arg[0];pct=int(arg[1]) if len(arg)>1 else 100;spp=int(arg[2]) if len(arg)>2 else 128;SOLTA="solta" in arg
LIST=json.load(open(D+"/list.json"))
if "/" in sel:k,n=map(int,sel.split("/"));LIST=LIST[k::n]
else:LIST=[x for x in LIST if x[0] in sel.split(",")]
OV=json.load(open(D+"/ajustes.json")) if os.path.exists(D+"/ajustes.json") else {}
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
S.render.engine="CYCLES";pr=bpy.context.preferences.addons["cycles"].preferences;pr.compute_device_type="OPTIX";pr.get_devices()
for d in pr.devices:d.use=d.type=="OPTIX"
S.cycles.device="GPU";S.cycles.samples=spp;S.cycles.use_denoising=True;S.cycles.denoiser="OPENIMAGEDENOISE";S.cycles.max_bounces=8
S.render.resolution_x=880;S.render.resolution_y=660;S.render.resolution_percentage=pct;S.view_settings.view_transform="Khronos PBR Neutral"
S.render.image_settings.file_format="PNG";S.render.use_persistent_data=False
if SOLTA:S.render.resolution_x=S.render.resolution_y=880;S.render.film_transparent=True;S.render.image_settings.color_mode="RGBA"
def lin(h):
    h=h.lstrip("#");return tuple(((c/12.92) if c<=.04045 else ((c+.055)/1.055)**2.4) for c in(int(h[i:i+2],16)/255 for i in(0,2,4)))+(1,)
def mat(name):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;return m,t,t.nodes["Principled BSDF"]
def N(t,ty,**k):
    n=t.nodes.new(ty)
    for a,v in k.items():setattr(n,a,v)
    return n
def math_(t,op,a,b=None):
    n=N(t,"ShaderNodeMath",operation=op)
    for i,v in enumerate((a,b)):
        if v is None:continue
        if hasattr(v,"links"):t.links.new(v,n.inputs[i])
        else:n.inputs[i].default_value=v
    return n.outputs[0]
MATS={}
MARM=[False]
def plastic(color,axis,size,kind):
    key=(color,axis,round(size,1),kind,MARM[0])
    if key in MATS:return MATS[key]
    m,t,b=mat("p");l=t.links;b.inputs["Base Color"].default_value=lin(color)
    if kind=="mirror":b.inputs["Metallic"].default_value=1;b.inputs["Base Color"].default_value=(.9,.92,.95,1);b.inputs["Roughness"].default_value=.04
    elif kind=="steel":b.inputs["Metallic"].default_value=1;b.inputs["Base Color"].default_value=(.78,.8,.83,1);b.inputs["Roughness"].default_value=.24
    elif kind=="photo":b.inputs["Roughness"].default_value=.18
    elif kind=="resin":b.inputs["Transmission Weight"].default_value=.55;b.inputs["Roughness"].default_value=.05;b.inputs["Coat Weight"].default_value=1
    elif kind=="liso":b.inputs["Roughness"].default_value=.4;b.inputs["Specular IOR Level"].default_value=.45;b.inputs["Subsurface Weight"].default_value=.05;b.inputs["Subsurface Radius"].default_value=(.01,.01,.01)
    elif kind=="tulle":b.inputs["Alpha"].default_value=.45;b.inputs["Roughness"].default_value=.7
    elif kind=="glass":b.inputs["Alpha"].default_value=.15;b.inputs["Roughness"].default_value=.06;b.inputs["Coat Weight"].default_value=1;b.inputs["Coat Roughness"].default_value=.03
    elif kind=="glow":b.inputs["Emission Color"].default_value=(1,.78,.5,1);b.inputs["Emission Strength"].default_value=1.25
    elif kind=="neon":b.inputs["Emission Color"].default_value=lin(color);b.inputs["Emission Strength"].default_value=3.2;b.inputs["Roughness"].default_value=.5
    elif kind=="lit":
        # Litofania acesa: brilha com a cor de cada ponto e quase não reflete a sala.
        v=N(t,"ShaderNodeVertexColor",layer_name="cor");l.new(v.outputs[0],b.inputs["Emission Color"]);b.inputs["Emission Strength"].default_value=1.7;b.inputs["Base Color"].default_value=(.08,.07,.06,1);b.inputs["Roughness"].default_value=.7
    elif kind=="glitter":
        v=N(t,"ShaderNodeTexVoronoi");c=N(t,"ShaderNodeTexCoord");l.new(c.outputs["Object"],v.inputs["Vector"]);v.inputs["Scale"].default_value=130/size;b.inputs["Metallic"].default_value=.85;b.inputs["Roughness"].default_value=.25
        nm=N(t,"ShaderNodeNormalMap",space="OBJECT");nm.inputs["Strength"].default_value=.35;l.new(v.outputs["Color"],nm.inputs["Color"]);l.new(nm.outputs[0],b.inputs["Normal"])
    else:
        if MARM[0] and sum(x*y for x,y in zip(lin(color),(.21,.72,.07)))>.55:
            # Filamento marmorizado: pontinhos escuros de dois tamanhos no branco.
            co=N(t,"ShaderNodeTexCoord");tone=None
            for sc,cut,hue in((size/.95,.16,"#3c3d42"),(size/2.1,.13,"#6e6f76")):
                v=N(t,"ShaderNodeTexVoronoi");l.new(co.outputs["Object"],v.inputs["Vector"]);v.inputs["Scale"].default_value=sc/size*1.0;mx=N(t,"ShaderNodeMix",data_type="RGBA");l.new(math_(t,"LESS_THAN",v.outputs["Distance"],cut),mx.inputs[0])
                if tone:l.new(tone,mx.inputs[6])
                else:mx.inputs[6].default_value=lin(color)
                mx.inputs[7].default_value=lin(hue);tone=mx.outputs[2]
            l.new(tone,b.inputs["Base Color"])
        b.inputs["Roughness"].default_value=.42;b.inputs["Specular IOR Level"].default_value=.45;b.inputs["Subsurface Weight"].default_value=.06;b.inputs["Subsurface Radius"].default_value=(.01,.01,.01)
        c=N(t,"ShaderNodeTexCoord");x=N(t,"ShaderNodeSeparateXYZ");l.new(c.outputs["Object"],x.inputs[0]);nx=N(t,"ShaderNodeSeparateXYZ");l.new(c.outputs["Normal"],nx.inputs[0])
        o=x.outputs;ax,p,q=(o[1],o[0],o[2]) if axis=="y" else (o[2],o[0],o[1]);na=nx.outputs[1 if axis=="y" else 2]
        fine=kind=="fine";per=size/(320 if fine else 150)
        side=math_(t,"SINE",math_(t,"MULTIPLY",ax,2*math.pi/per))
        diag=math_(t,"SINE",math_(t,"MULTIPLY",math_(t,"ADD",p,q),2*math.pi/(per*1.5)))
        top=math_(t,"POWER",math_(t,"ABSOLUTE",na),8)
        h=math_(t,"ADD",math_(t,"MULTIPLY",side,math_(t,"SUBTRACT",1,top)),math_(t,"MULTIPLY",math_(t,"MULTIPLY",diag,top),.55))
        bp=N(t,"ShaderNodeBump");bp.inputs["Strength"].default_value=.1 if fine else .22;bp.inputs["Distance"].default_value=.0022;l.new(h,bp.inputs["Height"]);l.new(bp.outputs[0],b.inputs["Normal"])
    MATS[key]=m;return m
def wood(name,scale,tint=None):
    m,t,b=mat(name);l=t.links;c=N(t,"ShaderNodeTexCoord");mp=N(t,"ShaderNodeMapping");mp.inputs["Scale"].default_value=(scale,)*3;l.new(c.outputs["Object"],mp.inputs[0])
    def im(f,data):
        i=N(t,"ShaderNodeTexImage");i.image=bpy.data.images.load(A+name+"/"+f+".jpg",check_existing=True);i.image.colorspace_settings.name="Non-Color" if data else "sRGB";l.new(mp.outputs[0],i.inputs[0]);return i.outputs[0]
    col=im("Diffuse",0)
    if tint:
        h=N(t,"ShaderNodeHueSaturation");h.inputs["Saturation"].default_value,h.inputs["Value"].default_value=tint;l.new(col,h.inputs["Color"]);col=h.outputs[0]
    l.new(col,b.inputs["Base Color"]);l.new(im("Rough",1),b.inputs["Roughness"]);nm=N(t,"ShaderNodeNormalMap");nm.inputs[0].default_value=.6;l.new(im("nor_gl",1),nm.inputs["Color"]);l.new(nm.outputs[0],b.inputs["Normal"]);return m
def plaster(hexa):
    m,t,b=mat("w");l=t.links;b.inputs["Roughness"].default_value=.9;c=N(t,"ShaderNodeTexCoord");n=N(t,"ShaderNodeTexNoise");n.inputs["Scale"].default_value=2.2;n.inputs["Detail"].default_value=8;l.new(c.outputs["Object"],n.inputs["Vector"])
    r=N(t,"ShaderNodeMix",data_type="RGBA");a=lin(hexa);r.inputs[6].default_value=tuple(v*.86 for v in a[:3])+(1,);r.inputs[7].default_value=tuple(min(1,v*1.08) for v in a[:3])+(1,);l.new(n.outputs[0],r.inputs[0]);l.new(r.outputs[2],b.inputs["Base Color"])
    bp=N(t,"ShaderNodeBump");bp.inputs["Strength"].default_value=.25;bp.inputs["Distance"].default_value=.02;l.new(n.outputs[0],bp.inputs["Height"]);l.new(bp.outputs[0],b.inputs["Normal"]);return m
TH={ # mesa, escala, tinta, parede, luz mundo, adereços
 "claro":("oak_veneer_01",.45,None,"#e9dfd2",("potted_plant_04","ceramic_vase_01")),
 "casa":("white_oak_veneer",.45,None,"#cfd6cb",("potted_plant_02","ceramic_vase_01")),
 "escuro":("walnut_veneer",.45,(1,.75),"#3a4048",("potted_plant_04","brass_vase_03")),
 "natal":("walnut_veneer",.45,(1.05,.9),"#3f5347",("pine_sapling_small","brass_candleholders")),
 "festa":("white_oak_veneer",.45,(.6,1.35),"#efc4c2",("ceramic_vase_01","tea_set_01")),
 "trabalho":("oak_veneer_01",.45,(.9,.8),"#b9c4d0",("livros","potted_plant_04")),
}
G=dict(natal="natal",mug="escuro",gift_box="escuro",trophy="escuro",glitter_letter="escuro")
def theme(slug,tpl):
    if slug in OV and "tema" in OV[slug]:return OV[slug]["tema"]
    if tpl in G:return G[tpl]
    if any(w in tpl for w in("xmas","snow","advent","countdown","cookie_ornament","photo_ornament","gift_tag","button_magnet")):return "natal"
    if tpl in("cake_topper","glitter_topper","cake_stand","tray","cookie_cutter","stamp","ejector","dome_ejector","roller","grid_cutter","garland","text_base","napkin_ring","folding_box","stick_stand","mini_mic","rose_name","rose_scrunchie","rose_keychain","lash_case","lipstick_case","thermo_mold","birth_letter","floral_letter","nail_display","box","charm"):return "festa"
    if tpl in("pen_holder","business_card","desk_sign","scratch_counter","paper_clip","tube_case","coaster","qr_plaque","pix_plaque","wifi_plaque","qr_list","social_sign","layered_qr","button_tube","button_test","fit_test","nfc_keychain","can_opener","fabric_card","button_keychain"):return "trabalho"
    if tpl in("pot","screw_pot","tissue_box","rattan_letter","rattan_panel","line_art","layered_art","fabric_frame","family_pendant","photo_frame","photo_holder","lamp","lamp_letter","string_art","radial_art","puzzle","coloring","coloring_two","coloring_sunken","eva_stamp","dough_stamps","mini_tiles","bookmark","side_bookmark","fabric_bookmark"):return "casa"
    return "claro"
PROP={}
ONLY={"pine_sapling_small":"_a","brass_candleholders":"_02","tea_set_01":"teapot"}
def prop(name):
    """Coleção com o adereço de pé, no chão, com altura 1."""
    if name in PROP:return PROP[name]
    with bpy.data.libraries.load(f"{A}{name}/{name}.blend") as(s,d):d.objects=s.objects
    col=bpy.data.collections.new(name);obs=[o for o in d.objects if o and o.type=="MESH" and not o.name.lower().endswith(("lod1","lod2","lod3"))]
    # Arquivo com várias versões do mesmo vaso: fica só a primeira.
    if name in ONLY:obs=[o for o in obs if ONLY[name] in o.name]
    for o in d.objects:
        if o and(o in obs or o.type=="EMPTY"):col.objects.link(o)
    S.collection.children.link(col);bpy.context.view_layer.update()
    pts=[o.matrix_world@Vector(c) for o in obs for c in o.bound_box];lo=[min(p[i] for p in pts) for i in range(3)];hi=[max(p[i] for p in pts) for i in range(3)]
    s=1/max(hi[i]-lo[i] for i in range(3));S.collection.children.unlink(col);PROP[name]=(col,Matrix.Scale(s,4)@Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2])),(hi[2]-lo[2])*s);return PROP[name]
def box(sz,M,m,bev=.01):
    import bmesh
    me=bpy.data.meshes.new("b");bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=sz,verts=bm.verts);bmesh.ops.bevel(bm,geom=bm.edges[:] if bev<sz[2]*.4 else [e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z)>1e-6],offset=bev,segments=4,affect="EDGES");bm.to_mesh(me);bm.free();me.materials.append(m);o=bpy.data.objects.new("b",me);S.collection.objects.link(o);o.matrix_world=M;return o
def sheet(w,l,M,m,rad=.05):
    pts=[(sx*(w/2-rad)+rad*math.cos(a+i*math.pi/16),sy*(l/2-rad)+rad*math.sin(a+i*math.pi/16)) for sx,sy,a in((1,1,0),(-1,1,math.pi/2),(-1,-1,math.pi),(1,-1,math.pi*1.5)) for i in range(9)]
    n=len(pts);me=bpy.data.meshes.new("s");me.from_pydata([(x,y,0) for x,y in pts]+[(x,y,-.012) for x,y in pts],[],[tuple(range(n))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]);me.materials.append(m);o=bpy.data.objects.new("s",me);S.collection.objects.link(o);o.matrix_world=M
def paper(h,rough=.8):
    m,t,b=mat("pa");b.inputs["Base Color"].default_value=lin(h);b.inputs["Roughness"].default_value=rough;return m
def put(name,loc,size,rot):
    if name=="livros":
        z=0
        for i,(c,w,l,t) in enumerate((("#2f4858",.62,.86,.09),("#d8b98a",.56,.8,.07),("#a4553f",.5,.72,.06))):
            M=Matrix.Translation(Vector(loc)+Vector((0,0,z*size)))@Matrix.Rotation(rot+(.12,-.1,.2)[i],4,"Z")@Matrix.Scale(size,4)
            box((w,l,t),M@Matrix.Translation((0,0,t/2)),paper(c,.55),.012);box((w-.02,l-.03,t*.72),M@Matrix.Translation((.018,0,t/2)),paper("#f3ecdc"),.004);z+=t
        return
    col,M,h=prop(name);e=bpy.data.objects.new("prop",None);e.instance_type="COLLECTION";e.instance_collection=col;S.collection.objects.link(e)
    e.matrix_world=Matrix.Translation(loc)@Matrix.Rotation(rot,4,"Z")@Matrix.Scale(size,4)@M;return e
def plane(size,M,m):
    me=bpy.data.meshes.new("pl");s=size/2;me.from_pydata([(-s,-s,0),(s,-s,0),(s,s,0),(-s,s,0)],[],[(0,1,2,3)]);me.materials.append(m);o=bpy.data.objects.new("pl",me);S.collection.objects.link(o);o.matrix_world=M;return o
def area(loc,to,size,power,color):
    L=bpy.data.lights.new("a","AREA");L.size=size;L.energy=power;L.color=color;o=bpy.data.objects.new("a",L);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat("-Z","Y").to_euler();return o
W=bpy.data.worlds.new("w");S.world=W;W.use_nodes=True;wt=W.node_tree;env=wt.nodes.new("ShaderNodeTexEnvironment");wt.links.new(env.outputs[0],wt.nodes["Background"].inputs[0])
cam=bpy.data.objects.new("cam",bpy.data.cameras.new("cam"));S.collection.objects.link(cam);S.camera=cam;cam.data.lens=70;cam.data.dof.use_dof=not SOLTA
WM={}
# Os ramos entram no quadro só até a metade: o assunto é o vaso.
H0=lambda tips,h:h+(max(t.z for t in tips)-h)*.8
def kind(m):
    if m.get("glass"):return "glass"
    for w,k in(("espelho","mirror"),("foto","photo"),("resina","resin"),("tule","tulle"),("brilho","glitter"),("figurinha","photo")):
        if w in m["part"].lower():return k
    if m.get("ghost") and ("inox" in m["part"].lower() or m["object"]=="Celular"):return "steel" if "inox" in m["part"].lower() else "photo"
    # O que não é impresso não tem linha de camada.
    return "liso" if m.get("ghost") else "pla"
def branches(slug,P,mo,lo,hi):
    """Ramos de eucalipto saindo da boca do vaso. Devolve os pontos mais altos, para o enquadramento."""
    # A boca vem medida no tamanho de desenho; `k` leva para o tamanho da peça.
    rnd=random.Random(slug+"ramo");s=mo["k"];c=Vector((mo["x"]*s,mo["y"]*s));r=min(mo["r"]*s,26);top=float(hi[2]);H=float(hi[2]-lo[2]);L=max(48,min(74,H*.52))
    m,t,b=mat("folha");b.inputs["Roughness"].default_value=.55;b.inputs["Subsurface Weight"].default_value=.15;b.inputs["Subsurface Radius"].default_value=(.02,.03,.01)
    inf=N(t,"ShaderNodeVertexColor",layer_name="cor");t.links.new(inf.outputs[0],b.inputs["Base Color"])
    vs,fs,cs=[],[],[];tips=[]
    def tint(h,k):a=lin(h);return tuple(min(1,v*k) for v in a[:3])+(1,)
    n=7
    for i in range(n):
        a=i/n*math.tau+rnd.uniform(-.3,.3);out=Vector((math.cos(a),math.sin(a)));lean=rnd.uniform(.3,.75) if i else .08;ln=L*rnd.uniform(.72,1.05)
        base=c-out*r*.35;mouth=c+out*r*.5;pts=[]
        for j in range(25):
            u=j/24;zz=lo[2]+H*.45+(top-lo[2]-H*.45+ln)*u;q=max(0,(zz-top)/ln)
            xy=base.lerp(mouth,min(1,u*2.2))+out*ln*lean*q**1.6;pts.append(Vector((xy.x,xy.y,zz-ln*.22*lean*q**3)))
        tips.append(pts[-1])
        rings=[]
        for j,p in enumerate(pts):
            d=(pts[min(j+1,24)]-pts[max(j-1,0)]).normalized();x=d.cross(Vector((.3,.8,.1))).normalized();y=d.cross(x);w=1.15*(1-.65*j/24);k=len(vs)
            for q in range(6):vs.append(p+(x*math.cos(q*math.tau/6)+y*math.sin(q*math.tau/6))*w);cs.append(tint("#8a6f55",1))
            rings.append(k)
            if j:fs.extend((rings[j-1]+q,rings[j-1]+(q+1)%6,k+(q+1)%6,k+q) for q in range(6))
        # Folhas redondas aos pares, menores na ponta.
        for j in range(4,25):
            p=pts[j]
            if p.z<top-6:continue
            d=(pts[min(j+1,24)]-pts[max(j-1,0)]).normalized();q=(p.z-top)/ln;turn=j*1.571+rnd.uniform(-.3,.3)
            x=d.cross(Vector((.3,.8,.1))).normalized();y=d.cross(x);kk=rnd.uniform(.75,1.2)
            for sgn in(1,-1):
                o=(x*math.cos(turn)+y*math.sin(turn))*sgn;up=(o*.8+d*rnd.uniform(.35,.75)).normalized();sd=up.cross(d).normalized();nn=up.cross(sd);R=(9.2-5*max(0,q))*rnd.uniform(.85,1.12);k=len(vs)
                vs.append(p+up*R*.95-nn*R*.1);cs.append(tint("#7f9c86",kk))
                for g in range(14):
                    e=g*math.tau/14;vs.append(p+up*(R*.95-R*.95*math.cos(e))+sd*R*.8*math.sin(e)+nn*R*.16*abs(math.sin(e)));cs.append(tint("#93ad98",kk))
                fs.extend((k,k+1+g,k+1+(g+1)%14) for g in range(14))
    me=bpy.data.meshes.new("ramo");me.from_pydata(vs,[],fs);me.update();ca=me.color_attributes.new("cor","FLOAT_COLOR","POINT");ca.data.foreach_set("color",[v for q in cs for v in q]);me.materials.append(m)
    me.polygons.foreach_set("use_smooth",np.ones(len(me.polygons),bool));o=bpy.data.objects.new("ramo",me);S.collection.objects.link(o);o.matrix_world=P
    return tips
def sombria(J,V):
    """Quanto da área impressa é de cor escura, de 0 a 1."""
    at=0;dark=total=0
    for m in J["meta"]:
        n=m["n"]//3;t=V[at:at+n].reshape(-1,3,3);at+=n
        if m.get("ghost") or m.get("glass"):continue
        a=float(np.linalg.norm(np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]),axis=1).sum());total+=a
        if sum(x*y for x,y in zip(lin(m["color"]),(.21,.72,.07)))<.035:dark+=a
    return dark/max(total,1e-9)
def studio(slug,ov,J,P,lo,hi,w,h,d,dark=0):
    """Peça solta, de frente. Mesma luz para todas, com o contorno roxo da casa, para o catálogo parecer um só."""
    bg=wt.nodes["Background"];[wt.links.remove(l) for l in list(bg.inputs[0].links)];bg.inputs[0].default_value=(.82,.79,1,1);bg.inputs[1].default_value=.42
    # Peça escura some no fundo escuro do card: mais luz de frente e contorno mais forte.
    k=max(0,min(1,(dark-.35)/.3));bg.inputs[1].default_value+=.2*k
    thin=d<.16*max(w,h);az=ov.get("az",J.get("az") or (-.44 if thin else .34));el=max(.16,J.get("elev") or .16)
    tg=P@Vector(((lo+hi)/2).tolist());cam.location=tg+4.2*Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)));cam.rotation_euler=(tg-cam.location).to_track_quat("-Z","Y").to_euler()
    pts=[P@Vector((x,y,z)) for x in(lo[0],hi[0]) for y in(lo[1],hi[1]) for z in(lo[2],hi[2])]
    bpy.context.view_layer.update();I=cam.matrix_world.inverted();q=[I@p for p in pts];xs=[-p.x/p.z for p in q];ys=[-p.y/p.z for p in q]
    half=max(max(xs)-min(xs),max(ys)-min(ys))/2/.96;cam.data.sensor_width=36;cam.data.lens=18/half;cam.data.shift_x=(max(xs)+min(xs))/4/half;cam.data.shift_y=(max(ys)+min(ys))/4/half
    rad=max((p-tg).length for p in pts);turn=Matrix.Rotation(az,3,"Z")
    for at,size,power,color in(((-1.7,-2.2,2.3),1.6,95,(1,.97,.93)),((2.4,-2,.4),2.4,24,(.88,.86,1)),((2,1.7,1.4),1.1,120,(.52,.28,1)),((-2.2,1.6,-.6),1.1,70,(.8,.4,1))):area(tg+turn@Vector(at)*rad,tg,size*rad,power*(1+k*(.35 if at[1]<0 else 1.1))*rad*rad,color)
    S.view_settings.exposure=ov.get("luz",-.2 if ov.get("acende") else .1+.1*k);S.render.filepath=f"{D}/soltas/{slug}.png";bpy.ops.render.render(write_still=True)
    MATS.clear();[bpy.data.meshes.remove(m) for m in list(bpy.data.meshes) if m.users==0];print("PRONTO",slug,flush=True)
def run(slug,tpl):
    ov=OV.get(slug,{});MARM[0]=bool(ov.get("marmore"))
    for o in list(S.collection.objects):
        if o is not cam:bpy.data.objects.remove(o,do_unlink=True)
    J=json.load(open(f"{D}/mesh/{slug}.json"));V=np.fromfile(f"{D}/mesh/{slug}.bin","<f4").reshape(-1,3)
    lo,hi=V.min(0),V.max(0);w,h,d=hi-lo
    lie=ov.get("deita",bool(d<=17 and not any(m["y"] for m in J["meta"])))
    if SOLTA:lie=False
    size=float(max(w,h*1.15 if not lie else h*1.25,d*.8));k=1/size
    C=Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2 if lie else -lo[1],-lo[2] if lie else -(lo[2]+hi[2])/2))
    R=Matrix.Rotation(math.radians(ov.get("giro",-9)),4,"Z") if lie else Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
    P=R@Matrix.Scale(k,4)@C.to_4x4()
    groups={};at=0;tones={};T=np.fromfile(f"{D}/mesh/{slug}.cor","<f4").reshape(-1,3) if any("tint" in m for m in J["meta"]) else None
    for m in J["meta"]:
        n=m["n"]//3;groups.setdefault((ov.get("cor",{}).get(m["color"],m["color"]),"y" if m["y"] else "z","lit" if "tint" in m else "neon" if m.get("neon") else "glow" if ov.get("acende") and sum(lin(m["color"])[:3])>2.1 else "fine" if J.get("mouth") else kind(m),m["smooth"]),[]).append(V[at:at+n]);at+=n
        if "tint" in m:tones.setdefault(m["color"],[]).append(T[m["tint"]//3:m["tint"]//3+n])
    for(c,ax,kd,sm),vs in groups.items():
        v=np.concatenate(vs);u,ix=np.unique(v.round(4),axis=0,return_inverse=True);f=ix.reshape(-1,3);f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
        me=bpy.data.meshes.new("x");me.vertices.add(len(u));me.vertices.foreach_set("co",u.ravel());me.loops.add(len(f)*3);me.loops.foreach_set("vertex_index",f.ravel().astype("i4"));me.polygons.add(len(f));me.polygons.foreach_set("loop_start",np.arange(0,len(f)*3,3,dtype="i4"));me.update();me.validate()
        if kd=="lit":
            tone=np.ones((len(u),4),"f4");tone[ix.reshape(-1),:3]=np.concatenate(tones[c]);me.color_attributes.new("cor","FLOAT_COLOR","POINT").data.foreach_set("color",tone.ravel())
        me.materials.append(plastic(c,ax,size,kd))
        me.polygons.foreach_set("use_smooth",np.ones(len(me.polygons),bool));me.set_sharp_from_angle(angle=math.radians(ov.get("quina",50 if sm else 32)))
        o=bpy.data.objects.new("x",me);S.collection.objects.link(o);o.matrix_world=P
    if SOLTA:return studio(slug,ov,J,P,lo,hi,w*k,h*k,d*k,sombria(J,V))
    tips=[]
    if J.get("mouth"):
        # Na mesa do estúdio a peça de pé tem o z para cima; aqui ela chega deitada para trás.
        up=Matrix.Rotation(math.radians(-90),4,"X");J["mouth"]["k"]=float(hi[1]-lo[1])/J["mouth"]["tall"]
        tips=[P@up@p for p in branches(slug,P@up,J["mouth"],(lo[0],-hi[2],lo[1]),(hi[0],-lo[2],hi[1]))]
    th=theme(slug,tpl);wd,sc,tint,wall,props=TH[th]
    if th not in WM:WM[th]=(wood(wd,sc,tint),plaster(wall))
    table,wm=WM[th]
    H=(d if lie else h)*k;Wd=w*k;Dp=(h if lie else d)*k;rnd=random.Random(slug);dark=th in("escuro","natal")
    env.image=bpy.data.images.load(A+("photo_studio_loft_hall.hdr" if not dark else "brown_photostudio_02.hdr"),check_existing=True);wt.nodes["Background"].inputs[1].default_value=.55 if not dark else .35
    side=rnd.choice((-1,1));lift=0
    if lie:
        el,az,dist=math.radians(ov.get("alto",54)),ov.get("az",0),3.0;tg=Vector((0,-.01,H/2))
        lum=sum(m["n"]*sum(a*b for a,b in zip(lin(m["color"]),(.21,.72,.07))) for m in J["meta"])/sum(m["n"] for m in J["meta"])
        LIGHT=dict(claro="#e8dccb",casa="#dfe3d6",escuro="#d9d3c8",natal="#efe6d6",festa="#f4dcd8",trabalho="#dfe4ea");DEEP=dict(claro="#46685f",casa="#56705c",escuro="#2b3a4a",natal="#7a2226",festa="#b86f78",trabalho="#33506b")
        c=ov.get("papel") or (DEEP if lum>.3 else LIGHT)[th]
        if d<=17:sheet(Wd+.34,Dp+.3,Matrix.Rotation(math.radians(ov.get("giro",-9)+rnd.choice((-5,6))),4,"Z"),paper(c))
        table_z=-.012 if d<=17 else 0
    else:
        el,az,dist=max(.2,J.get("elev") or .2)*ov.get("el",1.05),ov.get("az",J.get("az") if J.get("az") is not None else (.32 if d>16 else .2)),3.25;tg=Vector((0,0,H*.48));table_z=0
        # Peça de parede: a parede encosta nas costas dela e a mesa fica lá embaixo.
        if ov.get("parede"):table_z=-1.4;plane(14,Matrix.Translation((0,Dp/2+.002,0))@Matrix.Rotation(math.radians(90),4,"X"),wm)
        else:plane(14,Matrix.Rotation(az,4,"Z")@Matrix.Translation((0,2.1,0))@Matrix.Rotation(math.radians(90),4,"X"),wm)
    if not lie and az:pass
    cam.location=tg+dist*Vector((math.sin(az)*math.cos(el),-math.cos(az)*math.cos(el),math.sin(el)))
    cam.rotation_euler=(tg-cam.location).to_track_quat("-Z","Y").to_euler()
    # enquadra a peça: menor zoom que a deixa inteira, com folga
    pts=[P@Vector((x,y,z)) for x in(lo[0],hi[0]) for y in(lo[1],hi[1]) for z in(lo[2],hi[2])]
    if tips:pts+=[Vector((0,0,H0(tips,h*k)))]
    bpy.context.view_layer.update();I=cam.matrix_world.inverted();q=[I@p for p in pts];xs=[-p.x/p.z for p in q];ys=[-p.y/p.z for p in q]
    fill=ov.get("zoom",.7 if lie else .88 if tips else .72);half=max((max(xs)-min(xs))/2,(max(ys)-min(ys))/2*880/660)/fill
    cam.data.sensor_width=36;cam.data.lens=18/half;cam.data.shift_x=(max(xs)+min(xs))/2/(2*half);cam.data.shift_y=((max(ys)+min(ys))/2)/(2*half)+(.0 if lie else .02)
    cam.data.dof.focus_distance=dist-(0 if lie else Dp*.3);cam.data.dof.aperture_fstop=.9*cam.data.lens/70 if lie else (1.1 if tips else ov.get("foco",.55))*cam.data.lens/70
    cd=lambda x,y,z:tuple(Matrix.Rotation(az,3,"Z")@Vector((x,y,z)))
    plane(14,Matrix.Translation((0,0,table_z))@Matrix.Rotation(math.radians(90 if lie else 0),4,"Z"),table)
    cx,cy=(max(xs)+min(xs))/2,(max(ys)+min(ys))/2
    def at_frame(u,v,rad):
        """Ponto da mesa que aparece em (u, v) do quadro, afastado da peça."""
        q=cam.matrix_world.to_3x3()@Vector((cx+u*half,cy+v*half*.75,-1));t=(table_z-cam.location.z)/q.z if q.z<-.02 else 9
        p=cam.location+q*min(t,5.2);p.z=table_z;l=Matrix.Rotation(-az,3,"Z")@p
        ex=(Wd*abs(math.cos(az))+Dp*abs(math.sin(az)))/2+rad;ey=(Dp*abs(math.cos(az))+Wd*abs(math.sin(az)))/2+rad
        if abs(l.x)<ex and l.y<ey:l.y=ey
        l.y=min(l.y,2.1-rad);return Matrix.Rotation(az,3,"Z")@l
    if lie:
        put(props[0],at_frame(side*.86,.72,.24),.6,rnd.random()*6);put(props[1],at_frame(-side*.9,.78,.16),.42,rnd.random()*6)
    elif not ov.get("parede"):
        put(props[0],at_frame(side*.66,-.02,.36),.8*max(.8,min(1.1,H)),rnd.random()*6);put(props[1],at_frame(-side*.74,-.08,.22),.5*max(.8,min(1.1,H)),rnd.random()*6)
    warm=(1,.86,.7);area(cd(side*-2.2,-.6,2.3),(0,0,.2),.55 if lie else 1.0,95 if not dark else 115,warm if not dark else (1,.88,.74));area(cd(side*2.4,-1.6,1.4),(0,0,.3),1.8,22 if not dark else 26,(.85,.92,1));area(cd(side*1.2,1.6,2),(0,0,.4),.6,35 if not dark else 60,(1,.95,.9))
    if th=="natal":
        for _ in range(26):
            m,t,b=mat("luz");b.inputs["Emission Color"].default_value=(1,.62,.25,1);b.inputs["Emission Strength"].default_value=28
            me=bpy.data.meshes.new("l");import bmesh;bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.012);bm.to_mesh(me);bm.free();me.materials.append(m);o=bpy.data.objects.new("l",me);S.collection.objects.link(o)
            o.location=cd(rnd.uniform(-1.6,1.6),rnd.uniform(1.3,1.95),rnd.uniform(.1,1.7)) if not lie else (rnd.uniform(-1.3,1.3),rnd.uniform(.75,1.3)+Dp*.2,rnd.uniform(.02,.1))
    S.view_settings.exposure=ov.get("luz",-.35 if ov.get("acende") else .15);S.render.filepath=f"{D}/out/{slug}.png";bpy.ops.render.render(write_still=True)
    MATS.clear();[bpy.data.meshes.remove(m) for m in list(bpy.data.meshes) if m.users==0];print("PRONTO",slug,th,"deitado" if lie else "em pé",flush=True)
for s,t,_ in LIST:
    try:run(s,t)
    except Exception as e:import traceback;traceback.print_exc();print("FALHOU",s,e,flush=True)
