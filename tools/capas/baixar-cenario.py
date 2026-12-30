import json,urllib.request,os,concurrent.futures as cf
H={"User-Agent":"asset-fetch"}
def g(u):return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=50).read()
jobs=[]
def files(a):return json.loads(g("https://api.polyhaven.com/files/"+a))
def model(a):
    b=files(a)["blend"]; r="1k"; e=b[r]["blend"]; d=f"assets/{a}"
    jobs.append((e["url"],f"{d}/{a}.blend")); [jobs.append((v["url"],f"{d}/{k}")) for k,v in e["include"].items()]
def tex(a):
    f=files(a)
    for m in("Diffuse","Rough","nor_gl"): jobs.append((f[m]["2k"]["jpg"]["url"],f"assets/{a}/{m}.jpg"))
def hdr(a): jobs.append((files(a)["hdri"]["1k"]["hdr"]["url"],f"assets/{a}.hdr"))
L=[(model,x) for x in "potted_plant_04 potted_plant_02 potted_plant_01 ceramic_vase_01 ceramic_vase_03 decorative_book_set_01 brass_candleholders wooden_bowl_01 tea_set_01 pine_sapling_small wooden_candlestick brass_vase_03".split()]+[(tex,x) for x in "oak_veneer_01 walnut_veneer white_oak_veneer".split()]+[(hdr,x) for x in "white_home_studio photo_studio_loft_hall christmas_photo_studio_04 brown_photostudio_02".split()]
def safe(t):
    try:t[0](t[1])
    except Exception as e:print(t[1],e)
def dl(j):
    u,p=j;p=os.path.normpath(p)
    assert p.startswith("assets/") and u.startswith("https://dl.polyhaven.org/"),(u,p)
    if os.path.exists(p):return 0
    os.makedirs(os.path.dirname(p),exist_ok=True);b=g(u);open(p,"wb").write(b);return len(b)
with cf.ThreadPoolExecutor(8) as x:
    list(x.map(safe,L)); print(len(jobs),"arquivos",sum(x.map(dl,jobs))//2**20,"MB")
