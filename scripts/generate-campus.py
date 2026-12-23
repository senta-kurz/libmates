# Generates public/library/campus-<md5>.svg, the garden/campus around the library (same isometry as the room).
# Run: python3 scripts/generate-campus.py out.svg, then rename to campus-<first 8 of md5>.svg and update room.tsx.
import sys, math, random
random.seed(7)
OUT=sys.argv[1]
X0,Y0,W,H=-762,-1141,3048,3423
def iso(a,b): return (611.5+150*a-150*b, 215+100*a+100*b)
def pts(ps): return " ".join(f"{x:.1f},{y:.1f}" for x,y in ps)
O='stroke="#2B2B2B" stroke-width="2.5" stroke-linejoin="round"'
L=[]  # (depth, svg)
def poly(ps,fill,extra=O): return f'<polygon points="{pts(ps)}" fill="{fill}" {extra}/>'
def rect(a0,a1,b0,b1,fill,extra=O,dy=0):
    return poly([(x,y-dy) for x,y in [iso(a0,b0),iso(a1,b0),iso(a1,b1),iso(a0,b1)]],fill,extra)
def box(a0,a1,b0,b1,h,top,left,right):
    s=[]
    s.append(poly([iso(a0,b1),iso(a1,b1),(iso(a1,b1)[0],iso(a1,b1)[1]-h),(iso(a0,b1)[0],iso(a0,b1)[1]-h)],left))
    s.append(poly([iso(a1,b0),iso(a1,b1),(iso(a1,b1)[0],iso(a1,b1)[1]-h),(iso(a1,b0)[0],iso(a1,b0)[1]-h)],right))
    s.append(rect(a0,a1,b0,b1,top,dy=h))
    return "".join(s)
def ell(a,b,r,fill,dy=0,extra=O):
    x,y=iso(a,b); return f'<ellipse cx="{x:.1f}" cy="{y-dy:.1f}" rx="{150*math.sqrt(2)*r:.1f}" ry="{100*math.sqrt(2)*r:.1f}" fill="{fill}" {extra}/>'
G=[]  # ground layer (no depth sort)
# grass with subtle stripes
G.append(f'<rect x="{X0}" y="{Y0}" width="{W}" height="{H}" fill="#A9D18E"/>')
for k in range(-14,16,2):
    G.append(rect(k,k+1,-12,14,"#A0CA84",extra=""))
def paving(a0,a1,b0,b1):
    G.append(rect(a0,a1,b0,b1,"#E6E0D5",extra='stroke="#2B2B2B" stroke-width="2.5" stroke-linejoin="round"'))
    a=a0+0.5
    while a<a1-0.01: G.append(f'<line x1="{iso(a,b0)[0]:.1f}" y1="{iso(a,b0)[1]:.1f}" x2="{iso(a,b1)[0]:.1f}" y2="{iso(a,b1)[1]:.1f}" stroke="#D2CABC" stroke-width="2"/>'); a+=0.5
    b=b0+0.5
    while b<b1-0.01: G.append(f'<line x1="{iso(a0,b)[0]:.1f}" y1="{iso(a0,b)[1]:.1f}" x2="{iso(a1,b)[0]:.1f}" y2="{iso(a1,b)[1]:.1f}" stroke="#D2CABC" stroke-width="2"/>'); b+=0.5
# paths
paving(2,3,4.9,14)        # front path
paving(-12,-0.9,1.5,2.5)  # left path
paving(5.9,16,1.5,2.5)    # right path
paving(2.5,3.5,-12,-2.9)  # back path to buildings
paving(-0.9,5.9,-0.9,4.9) # plaza around main room
paving(1.1,4.9,-2.9,-0.9) # plaza around group room
# fountain plaza (round)
G.append(ell(-3.2,-1.8,1.25,"#E6E0D5"))
paving(-3.6,-2.8,-0.8,1.5)
# hedges along plaza edges (with gaps at paths)
def hedge(a0,a1,b0,b1,h=28,flowers=False):
    s=box(a0,a1,b0,b1,h,"#77B260","#5E9A4B","#4F8A3E")
    if flowers:
        for _ in range(int(abs(a1-a0)*abs(b1-b0)*60)+3):
            a=random.uniform(a0+0.05,a1-0.05); b=random.uniform(b0+0.05,b1-0.05); x,y=iso(a,b)
            s+=f'<circle cx="{x:.1f}" cy="{y-h:.1f}" r="4" fill="{random.choice(["#F28B82","#FFD166","#F6F1E9","#E07A9B"])}" stroke="#2B2B2B" stroke-width="1"/>'
    L.append((a1+b1,s))
hedge(-1.4,-1.0,-0.9,1.4,flowers=True); hedge(-1.4,-1.0,2.6,4.9,flowers=True)
hedge(-1.4,1.9,5.0,5.4,flowers=True); hedge(3.1,6.4,5.0,5.4,flowers=True)
hedge(6.0,6.4,-0.9,1.4); hedge(6.0,6.4,2.6,5.4)
hedge(-1.4,1.0,-1.4,-1.0); 
hedge(5.0,5.4,-2.9,-0.9,flowers=True)
hedge(1.1,2.4,-3.4,-3.0); hedge(3.6,4.9,-3.4,-3.0)
# trees
def tree(a,b,s=1.0,autumn=False):
    x,y=iso(a,b); c1,c2,c3=("#E9A15B","#D9813F","#F3BE7C") if autumn else ("#7DB65A","#5E9E45","#9CCB6B")
    t=f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{46*s:.1f}" ry="{22*s:.1f}" fill="#000" opacity="0.12"/>'
    t+=f'<path d="M{x-7*s:.1f},{y:.1f} L{x-5*s:.1f},{y-70*s:.1f} L{x+5*s:.1f},{y-70*s:.1f} L{x+7*s:.1f},{y:.1f} Z" fill="#8B5E3C" {O}/>'
    for dx,dy,r,c in [(-26,-92,34,c2),(26,-96,34,c2),(0,-128,40,c1),(-14,-108,30,c1),(18,-112,28,c1),(-8,-138,16,c3)]:
        t+=f'<circle cx="{x+dx*s:.1f}" cy="{y+dy*s:.1f}" r="{r*s:.1f}" fill="{c}" {O if c!=c3 else ""}/>'
    L.append((a+b,t))
def pine(a,b,s=1.0):
    x,y=iso(a,b)
    t=f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{26*s:.1f}" ry="{13*s:.1f}" fill="#000" opacity="0.12"/>'
    t+=f'<path d="M{x:.1f},{y-150*s:.1f} L{x+30*s:.1f},{y-10*s:.1f} Q{x:.1f},{y+4*s:.1f} {x-30*s:.1f},{y-10*s:.1f} Z" fill="#4F8F55" {O}/>'
    t+=f'<path d="M{x:.1f},{y-150*s:.1f} L{x-30*s:.1f},{y-10*s:.1f} Q{x-12*s:.1f},{y-4*s:.1f} {x:.1f},{y-2*s:.1f} Z" fill="#3F7A47"/>'
    L.append((a+b,t))
def blocked(a,b):
    if -1.6<a<6.6 and -1.6<b<5.6: return True
    if 0.6<a<5.6 and -3.6<b<0: return True
    if 1.6<a<3.4 and b>4: return True
    if b<-3 and 2.1<a<3.9: return True
    if 1.1<b<2.9 and (a<-1 or a>5.5): return True
    if (a+3.2)**2+(b+1.8)**2<2.6: return True
    if -3.9<a<-2.5 and -1<b<1.6: return True
    for a0,a1,b0,b1 in BUILDINGS:
        if a0-3<a<a1+0.7 and b0-3<b<b1+0.7: return True
    return False
BUILDINGS=[(-1.0,2.0,-9.5,-5.5),(3.9,7.5,-9.0,-5.2),(8.2,11.5,-6.5,-3.2),(-6.5,-3.6,-10.5,-7.0)]
spots=[]
for _ in range(900):
    a=random.uniform(-11,14); b=random.uniform(-11,13)
    if blocked(a,b): continue
    if any((a-p)**2+(b-q)**2<1.1 for p,q in spots): continue
    spots.append((a,b))
for a,b in spots:
    r=random.random()
    if r<0.18: pine(a,b,random.uniform(0.9,1.15))
    else: tree(a,b,random.uniform(0.85,1.15),autumn=random.random()<0.15)
# fountain
fx,fy=-3.2,-1.8
f=ell(fx,fy,0.55,"#D9D4CB")+ell(fx,fy,0.55,"#D9D4CB",dy=18)+ell(fx,fy,0.45,"#9AD3E8",dy=18)
x,y=iso(fx,fy)
f+=f'<rect x="{x-9:.1f}" y="{y-70:.1f}" width="18" height="52" fill="#D9D4CB" {O}/>'
f+=f'<ellipse cx="{x:.1f}" cy="{y-70:.1f}" rx="38" ry="14" fill="#D9D4CB" {O}/><ellipse cx="{x:.1f}" cy="{y-72:.1f}" rx="28" ry="9" fill="#9AD3E8"/>'
f+=f'<path d="M{x:.1f},{y-74:.1f} q-4,-30 0,-38 q4,8 0,38" fill="#CFEFF8" {O}/>'
L.append((fx+fy+0.6,f))
# benches and parasol tables
def bench(a,b,along_a=True):
    a1,b1=(a+0.45,b+0.12) if along_a else (a+0.12,b+0.45)
    L.append((a1+b1,box(a,a1,b,b1,16,"#B57A4C","#97623A","#82532F")))
for a,b,al in [(-4.6,-1.0,False),(-3.0,-0.2,True),(-2.0,-3.2,True),(0.4,2.75,True),(4.0,2.75,True),(-6,2.65,True),(8,2.65,True),(7.4,1.2,True),(2.95+0.25,7,False),(1.6,7.5,False)]:
    bench(a,b,al)
def parasol(a,b,c):
    x,y=iso(a,b)
    s=box(a-0.18,a+0.18,b-0.18,b+0.18,20,"#B57A4C","#97623A","#82532F")
    s+=f'<rect x="{x-2:.1f}" y="{y-95:.1f}" width="4" height="78" fill="#6B4A2E"/>'
    s+=f'<path d="M{x-52:.1f},{y-88:.1f} L{x:.1f},{y-118:.1f} L{x+52:.1f},{y-88:.1f} Q{x:.1f},{y-78:.1f} {x-52:.1f},{y-88:.1f} Z" fill="{c}" {O}/>'
    L.append((a+b+0.2,s))
parasol(-5.4,-3.0,"#F5C07A"); parasol(-4.2,-4.2,"#F5C07A")
# buildings at the back
def building(a0,a1,b0,b1,h,wall,side,glass=True):
    s=box(a0,a1,b0,b1,h,"#B9C0C2",side,wall)
    # windows on both visible faces
    rows=int(h//70)
    for r in range(rows):
        yy=h-30-r*70
        n=int((a1-a0)/0.5)
        for i in range(n):
            aa=a0+0.12+i*0.5; p=[iso(aa,b1),iso(aa+0.3,b1)]
            s+=poly([(p[0][0],p[0][1]-yy),(p[1][0],p[1][1]-yy),(p[1][0],p[1][1]-yy+40),(p[0][0],p[0][1]-yy+40)],"#BFDDE8","stroke=\"#2B2B2B\" stroke-width=\"1.5\"")
        n=int((b1-b0)/0.5)
        for i in range(n):
            bb=b0+0.12+i*0.5; p=[iso(a1,bb),iso(a1,bb+0.3)]
            s+=poly([(p[0][0],p[0][1]-yy),(p[1][0],p[1][1]-yy),(p[1][0],p[1][1]-yy+40),(p[0][0],p[0][1]-yy+40)],"#BFDDE8","stroke=\"#2B2B2B\" stroke-width=\"1.5\"")
    L.append((a1+b1,s))
building(-1.0,2.0,-9.5,-5.5,290,"#F3EDE4","#E2D8CA")
building(3.9,7.5,-9.0,-5.2,360,"#D58A6A","#BF7457")
building(8.2,11.5,-6.5,-3.2,250,"#F3EDE4","#E2D8CA")
building(-6.5,-3.6,-10.5,-7.0,220,"#D58A6A","#BF7457")
L.sort(key=lambda t:t[0])
svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="{X0} {Y0} {W} {H}">'+"".join(G)+"".join(s for _,s in L)+'</svg>'
open(OUT,"w").write(svg); print(len(svg)//1024,"KB", len(spots),"trees")
