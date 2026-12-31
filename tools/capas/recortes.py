# blender -b -P recortes.py -- [slugs|k/n] [res%] [amostras]
# Com "poses", não renderiza: grava em poses.json onde cada peça ficou, para o card da lista mostrar o mesmo conjunto em 3D.
# Coleções do estúdio: as peças flutuando, com fundo transparente. Lê o que `exportar-colecoes.cjs` deixou.
import bpy,sys,json,os,math,random,glob
import numpy as np
from mathutils import Matrix,Vector
D=os.path.dirname(os.path.abspath(__file__))
arg=sys.argv[sys.argv.index("--")+1:];POSES={} if "poses" in arg else None;arg=[a for a in arg if a!="poses"];sel=arg[0];pct=int(arg[1]) if len(arg)>1 else 100;spp=int(arg[2]) if len(arg)>2 else 96
LIST=sorted(os.path.basename(f)[:-5] for f in glob.glob(D+"/colecoes/*.json"))
if "/" in sel:k,n=map(int,sel.split("/"));LIST=LIST[k::n]
else:LIST=sel.split(",")
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
S.render.engine="CYCLES";pr=bpy.context.preferences.addons["cycles"].preferences;pr.compute_device_type="OPTIX";pr.get_devices()
for d in pr.devices:d.use=d.type=="OPTIX"
S.cycles.device="GPU";S.cycles.samples=spp;S.cycles.use_denoising=True;S.cycles.denoiser="OPENIMAGEDENOISE";S.cycles.max_bounces=6
RX,RY=1120,900
S.render.resolution_x=RX;S.render.resolution_y=RY;S.render.resolution_percentage=pct;S.view_settings.view_transform="Khronos PBR Neutral";S.view_settings.exposure=.1
S.render.film_transparent=True;S.render.image_settings.file_format="PNG";S.render.image_settings.color_mode="RGBA"
lin=lambda h:tuple(((c/12.92) if c<=.04045 else ((c+.055)/1.055)**2.4) for c in(int(h.lstrip("#")[i:i+2],16)/255 for i in(0,2,4)))+(1,)
MATS={}
def plastic(color,axis,size):
    """Plástico fosco com as camadas da impressão aparecendo de leve."""
    key=(color,axis,round(size,1))
    if key in MATS:return MATS[key]
    m=bpy.data.materials.new("p");m.use_nodes=True;t=m.node_tree;l=t.links;b=t.nodes["Principled BSDF"];N=t.nodes.new
    b.inputs["Base Color"].default_value=lin(color);b.inputs["Roughness"].default_value=.38;b.inputs["Specular IOR Level"].default_value=.5;b.inputs["Subsurface Weight"].default_value=.05;b.inputs["Subsurface Radius"].default_value=(.01,.01,.01)
    c=N("ShaderNodeTexCoord");x=N("ShaderNodeSeparateXYZ");l.new(c.outputs["Object"],x.inputs[0]);s=N("ShaderNodeMath");s.operation="MULTIPLY";l.new(x.outputs[1 if axis=="y" else 2],s.inputs[0]);s.inputs[1].default_value=2*math.pi*150/size
    w=N("ShaderNodeMath");w.operation="SINE";l.new(s.outputs[0],w.inputs[0]);p=N("ShaderNodeBump");p.inputs["Strength"].default_value=.16;p.inputs["Distance"].default_value=.002*size;l.new(w.outputs[0],p.inputs["Height"]);l.new(p.outputs[0],b.inputs["Normal"])
    MATS[key]=m;return m
def area(loc,size,power,color):
    L=bpy.data.lights.new("a","AREA");L.size=size;L.energy=power;L.color=color;o=bpy.data.objects.new("a",L);S.collection.objects.link(o);o.location=loc;o.rotation_euler=(-Vector(loc)).to_track_quat("-Z","Y").to_euler()
W=bpy.data.worlds.new("w");S.world=W;W.use_nodes=True;W.node_tree.nodes["Background"].inputs[0].default_value=(.8,.76,1,1);W.node_tree.nodes["Background"].inputs[1].default_value=.42
cam=bpy.data.objects.new("cam",bpy.data.cameras.new("cam"));S.collection.objects.link(cam);S.camera=cam;cam.data.sensor_width=36
FLIP=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
def rows_of(sz,ratio):
    """Quebra em fileiras que deixa o conjunto mais compacto."""
    best=None
    for r in range(1,len(sz)+1):
        cut=[round(i*len(sz)/r) for i in range(r+1)];rows=[list(range(cut[i],cut[i+1])) for i in range(r)]
        w=max(sum(sz[i][0] for i in q) for q in rows);h=sum(max(sz[i][1] for i in q) for q in rows);v=max(w/ratio,h)
        if best is None or v<best[0]:best=(v,rows)
    return best[1]
def run(slug):
    for o in list(S.collection.objects):
        if o is not cam:bpy.data.objects.remove(o,do_unlink=True)
    J=json.load(open(f"{D}/colecoes/{slug}.json"));V=np.fromfile(f"{D}/colecoes/{slug}.bin","<f4").reshape(-1,3);at=0;P=[]
    for it in J:
        n=sum(m["n"] for m in it["meta"])//3;P.append((it["meta"],V[at:at+n]));at+=n
    kept=list(range(len(P))) if len(P)<=10 else [round(i*(len(P)-1)/8) for i in range(9)];P=[P[i] for i in kept]
    rnd=random.Random(slug);sz=[]
    for _,v in P:lo,hi=v.min(0),v.max(0);sz.append((hi-lo).tolist())
    # Peça baixa e larga é virada para mostrar o tampo; na conta das fileiras a profundidade vira altura.
    low=[s[1]<.3*min(s[0],s[2]) for s in sz];sz=[[s[0],s[1]*.5+s[2]*.86,s[2]] if l and len(P)>1 else s for s,l in zip(sz,low)]
    big=max(max(s[0],s[1]) for s in sz)
    # Peça bem menor que a maior ganha um empurrão, senão some ao lado dela.
    grow=[max(1,min(1.5,.55*big/max(s[0],s[1]))) for s in sz];sz=[[a*g for a in s] for s,g in zip(sz,grow)]
    rows=rows_of(sz,1.25);solo=len(P)==1;y=0;pts=[]
    for r,row in enumerate(rows):
        rh=max(sz[i][1] for i in row);gap=big*(.05 if len(P)<6 else .07);x=-(sum(sz[i][0] for i in row)+gap*(len(row)-1))/2
        for c,i in enumerate(row):
            meta,v=P[i];lo,hi=v.min(0),v.max(0);w,h,d=sz[i];deep=d>.3*min(w,h);side=1 if (x+w/2)<0 else -1
            yaw=math.radians(-24 if solo and not deep else -20 if solo else side*rnd.uniform(9,20));roll=math.radians(0 if solo and deep else -5 if solo else rnd.uniform(3,9)*(1 if (r+c)%2 else -1)*(.5 if deep else 1));pitch=math.radians(56 if low[i] and not solo else 42 if low[i] else 9 if deep else rnd.uniform(-7,5))
            M=Matrix.Translation((x+w/2,(-1 if (r+c)%2 else 1)*big*.09*(not solo),-(y+rh/2)))@Matrix.Rotation(roll,4,"Y")@Matrix.Rotation(yaw,4,"Z")@Matrix.Rotation(pitch,4,"X")@FLIP@Matrix.Scale(grow[i],4)@Matrix.Translation(-Vector(((lo+hi)/2).tolist()))
            if POSES is not None:
                # No sistema da tela: y para cima e z para quem olha. Por colunas, como o three.js lê.
                T=FLIP.inverted()@M;POSES.setdefault(slug,[]).append([kept[i],*(round(T[a][b],4 if b<3 else 2) for b in range(4) for a in range(3))]);x+=w+gap;continue
            q=0;groups={}
            for m in meta:groups.setdefault((m["color"],"y" if m["y"] else "z",m["smooth"]),[]).append(v[q:q+m["n"]//3]);q+=m["n"]//3
            for(col,ax,sm),vs in groups.items():
                a=np.concatenate(vs);u,ix=np.unique(a.round(4),axis=0,return_inverse=True);f=ix.reshape(-1,3);f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
                me=bpy.data.meshes.new("x");me.vertices.add(len(u));me.vertices.foreach_set("co",u.ravel());me.loops.add(len(f)*3);me.loops.foreach_set("vertex_index",f.ravel().astype("i4"));me.polygons.add(len(f));me.polygons.foreach_set("loop_start",np.arange(0,len(f)*3,3,dtype="i4"));me.update();me.validate()
                me.materials.append(plastic(col,ax,big));me.polygons.foreach_set("use_smooth",np.ones(len(me.polygons),bool));me.set_sharp_from_angle(angle=math.radians(50 if sm else 32));o=bpy.data.objects.new("x",me);S.collection.objects.link(o);o.matrix_world=M
            pts+=[M@Vector((a,b,c)) for a in(lo[0],hi[0]) for b in(lo[1],hi[1]) for c in(lo[2],hi[2])];x+=w+gap
        y+=rh+gap
    if POSES is not None:return
    ctr=sum(pts,Vector())/len(pts);R=max((p-ctr).length for p in pts)
    el=math.radians(9);cam.location=ctr+Vector((0,-math.cos(el),math.sin(el)))*R*4.6;cam.rotation_euler=(ctr-cam.location).to_track_quat("-Z","Y").to_euler();cam.data.clip_end=R*40;cam.data.clip_start=R*.05
    bpy.context.view_layer.update();I=cam.matrix_world.inverted();q=[I@p for p in pts];xs=[-p.x/p.z for p in q];ys=[-p.y/p.z for p in q]
    half=max((max(xs)-min(xs))/2,(max(ys)-min(ys))/2*RX/RY)/.96;cam.data.lens=18/half;cam.data.shift_x=(max(xs)+min(xs))/2/(2*half);cam.data.shift_y=(max(ys)+min(ys))/2/(2*half)
    # Luz de estúdio com o contorno roxo da casa.
    def lamp(p,size,power,color):
        L=bpy.data.lights.new("a","AREA");L.size=size*R;L.energy=power*R*R;L.color=color;o=bpy.data.objects.new("a",L);S.collection.objects.link(o);o.location=ctr+Vector(p)*R;o.rotation_euler=(ctr-o.location).to_track_quat("-Z","Y").to_euler()
    lamp((-1.7,-2.2,2.3),1.6,95,(1,.97,.93));lamp((2.4,-2,.4),2.4,22,(.86,.84,1));lamp((2,1.7,1.4),1.1,130,(.52,.28,1));lamp((-2.2,1.6,-.6),1.1,80,(.95,.3,.9))
    S.render.filepath=f"{D}/recortes/{slug}.png";bpy.ops.render.render(write_still=True);MATS.clear();[bpy.data.meshes.remove(m) for m in list(bpy.data.meshes) if m.users==0];print("PRONTO",slug,flush=True)
for s in LIST:
    try:run(s)
    except Exception:import traceback;traceback.print_exc();print("FALHOU",s,flush=True)
if POSES is not None:json.dump(dict(sorted((k,v) for k,v in POSES.items() if k!="testes")),open(D+"/poses.json","w"),separators=(",",":"))
