"""広い町の地図 (仕様035) を描く。前の地図の6つの建物を使い、新しい9つを同じ色で足す。
使い方: python3 scripts/art/town-map.py docs/samples/town-map-6.png src/ui/assets/town-map.png
"""
import random, sys
from PIL import Image, ImageDraw
SRC, OUT = sys.argv[1], sys.argv[2]
old = Image.open(SRC).convert('RGB')
CELL=32; LEFT=1; TOP=1.75; W=int(15.75*CELL); H=int(6.5*CELL)
O=(76,47,51); D=(90,56,58); DB=(108,70,72); BR=(136,78,65); B2=(158,102,85); B3=(184,125,98)
WALL=(249,201,146); SH=(220,156,94); CR=(255,240,216); OR=(231,119,62); GL=(132,148,173); GL2=(120,92,93)
G=(179,159,57); G2=(164,145,53); G3=(194,166,53); G4=(138,124,55); G5=(111,105,62); ROAD=(251,188,117); RED=(216,72,44); BL=(79,154,148)
GRASS={G,G2,G3,G4,G5}
random.seed(35)
im=Image.new('RGB',(W,H),G); d=ImageDraw.Draw(im)
px=im.load()
for _ in range(W*H//7):
    x,y=random.randrange(W),random.randrange(H); c=random.choice([G2,G3,G3,G2])
    for k in range(random.randint(1,4)):
        if x+k<W: px[x+k,y]=c
# 空と山
strip=old.crop((0,0,288,17)); 
im.paste(strip,(0,0)); im.paste(strip.crop((20,0,236,17)),(288,0))
for x in range(W):
    im.paste(G4,(x,17,x+1,19+ (x*7%5)%3))
def pos(x,y): return int((x+LEFT)*CELL), int((y+TOP)*CELL)
# 道
def road(grow,c):
    for y in (0,2,4):
        a=pos(0,y); b=pos(12,y); d.rectangle((a[0]-6-grow,a[1]-6-grow,b[0]+6+grow,b[1]+6+grow),fill=c)
    for x in (0,3,6,9,12):
        a=pos(x,0); b=pos(x,4); d.rectangle((a[0]-6-grow,a[1]-6-grow,b[0]+6+grow,b[1]+6+grow),fill=c)
road(2,G4); road(1,B2); road(0,ROAD)
for _ in range(260):
    x,y=random.randrange(W),random.randrange(H)
    if px[x,y]==ROAD: px[x,y]=(249,201,146)
SKY={(229,131,120),(248,158,98),(120,92,93),(251,188,117),(108,70,72)}
def cut(box,more=set()):
    """まわりの草を透明にして切り抜く。"""
    c=old.crop(box).convert('RGBA'); p=c.load(); w,h=c.size
    todo=[(x,y) for x in range(w) for y in (0,h-1)]+[(x,y) for y in range(h) for x in (0,w-1)]
    seen=set()
    while todo:
        x,y=todo.pop()
        if (x,y) in seen or not(0<=x<w and 0<=y<h): continue
        seen.add((x,y))
        if p[x,y][:3] not in GRASS|{ROAD}|more: continue
        p[x,y]=(0,0,0,0); todo+= [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]
    return c
def layer(w,h):
    c=Image.new('RGBA',(w,h),(0,0,0,0)); return c,ImageDraw.Draw(c)
def box(q,a,f,o=O): q.rectangle(a,fill=f,outline=o)
def windows(q,x0,y0,n,step,w=4,h=5,f=GL):
    for i in range(n): box(q,(x0+i*step,y0,x0+i*step+w,y0+h),f,D)
def university():
    c,q=layer(66,44)
    box(q,(2,20,63,42),WALL); q.rectangle((3,38,62,41),fill=SH)
    q.polygon([(2,20),(8,13),(57,13),(63,20)],fill=B3,outline=O)
    box(q,(25,8,40,42),WALL); q.polygon([(23,9),(32,0),(33,0),(42,9)],fill=OR,outline=O)
    q.ellipse((29,10,36,17),fill=CR,outline=O); q.line((32,12,32,14,34,14),fill=O)
    windows(q,6,24,3,6); windows(q,43,24,3,6); windows(q,6,32,3,6,4,4); windows(q,43,32,3,6,4,4)
    windows(q,28,21,2,6,3,5); box(q,(29,31,36,42),BR,O); q.line((32,32,32,41),fill=O); return c
def library():
    c,q=layer(62,38)
    box(q,(3,14,58,36),WALL); q.polygon([(1,14),(30,2),(31,2),(60,14)],fill=B2,outline=O)
    box(q,(24,7,37,12),CR); q.line((30,7,30,12),fill=O); q.line((26,9,28,9),fill=BL); q.line((33,9,35,9),fill=BL)
    for x in (6,16,42,52): box(q,(x,15,x+4,34),CR,D)
    windows(q,11,19,1,1,3,10); windows(q,47,19,1,1,3,10)
    box(q,(25,20,36,36),BR,O); q.line((30,21,30,35),fill=O); q.rectangle((0,34,61,37),fill=SH,outline=O); return c
def hospital():
    c,q=layer(64,46)
    box(q,(4,12,59,44),CR); q.rectangle((5,40,58,43),fill=WALL)
    box(q,(20,3,43,44),(255,248,236)); box(q,(27,6,36,15),RED,O)
    q.rectangle((31,7,32,14),fill=CR); q.rectangle((28,10,35,11),fill=CR)
    for y in (17,25,33): windows(q,7,y,2,6); windows(q,46,y,2,6)
    windows(q,24,19,3,6,4,5); windows(q,24,27,3,6,4,4)
    box(q,(26,35,37,44),GL,O); q.line((31,36,31,43),fill=O); q.rectangle((22,33,41,35),fill=BL,outline=O); return c
def station():
    c,q=layer(70,44)
    box(q,(6,18,63,38),WALL); q.polygon([(2,18),(9,9),(60,9),(67,18)],fill=RED,outline=O)
    q.polygon([(24,14),(34,3),(35,3),(45,14)],fill=OR,outline=O); q.ellipse((30,8,39,17),fill=CR,outline=O); q.line((34,10,34,13,36,13),fill=O)
    windows(q,10,22,3,6); windows(q,43,22,3,6); box(q,(28,24,41,38),BR,O); q.line((34,25,34,37),fill=O)
    q.rectangle((0,39,69,43),fill=GL2,outline=O)
    for x in range(3,68,5): q.line((x,40,x,42),fill=B3)
    return c
def mountain():
    c,q=layer(72,50)
    q.polygon([(0,49),(22,14),(34,28),(46,4),(71,49)],fill=GL2,outline=O)
    q.polygon([(46,5),(39,18),(43,16),(46,20),(50,15),(54,19)],fill=CR,outline=O); q.polygon([(22,15),(17,23),(21,21),(24,24),(28,21)],fill=CR,outline=O)
    q.polygon([(46,20),(56,24),(66,48),(48,48)],fill=DB); q.polygon([(24,26),(33,30),(38,48),(26,48)],fill=DB)
    q.line([(30,49),(36,42),(31,36),(40,31),(37,25),(44,20)],fill=ROAD,width=1)
    q.line((46,4,46,0),fill=O); q.rectangle((47,0,51,2),fill=RED); return c
def stadium():
    c,q=layer(70,42)
    q.ellipse((1,6,68,41),fill=WALL,outline=O); q.ellipse((1,3,68,35),fill=B3,outline=O)
    for i in range(6,64,5): q.point((i,30),fill=CR)
    q.ellipse((9,8,60,30),fill=OR,outline=D); q.ellipse((16,12,53,26),fill=(143,160,70),outline=CR)
    q.line((34,12,34,26),fill=CR); q.ellipse((30,16,38,22),outline=CR)
    for x in (4,34,65): q.line((x,12 if x!=34 else 4,x,2 if x!=34 else 0),fill=O); q.rectangle((x-2,0,x+2,2),fill=(255,217,138),outline=O)
    for x in range(12,60,8): q.line((x,37,x,40),fill=BR)
    return c
def park():
    c,q=layer(68,42)
    q.ellipse((22,24,64,41),fill=GL,outline=O); q.ellipse((27,27,58,37),fill=(160,176,196)); q.line((34,31,42,31),fill=CR); q.line((46,34,52,34),fill=CR)
    q.line([(2,34),(7,12),(12,34)],fill=O); q.line([(22,34),(17,12)],fill=O); q.line((7,12,24,12),fill=O); q.line([(24,12),(29,34)],fill=O)
    for x in (11,18): q.line((x,13,x,27),fill=D); q.line((x+3,13,x+3,27),fill=D); q.rectangle((x-1,27,x+4,28),fill=RED,outline=O)
    q.polygon([(38,6),(43,6),(60,22),(54,22)],fill=OR,outline=O); q.line((37,6,37,22),fill=O); q.line((41,8,41,22),fill=O)
    for y in (10,14,18): q.line((37,y,41,y),fill=O)
    return c
def workshop():
    c,q=layer(64,40)
    box(q,(4,16,59,38),B2)
    for x in range(8,58,4): q.line((x,17,x,37),fill=BR)
    for i in range(3): q.polygon([(4+i*18,16),(4+i*18,5),(22+i*18,16)],fill=GL2,outline=O); q.line((6+i*18,8,6+i*18,14),fill=GL)
    box(q,(51,0,57,12),BR); box(q,(10,21,26,33),GL); q.line((18,21,18,33),fill=O); q.line((10,27,26,27),fill=O)
    box(q,(34,20,54,38),SH); q.line((44,21,44,37),fill=O)
    q.ellipse((39,24,49,34),fill=CR,outline=O); q.ellipse((42,27,46,31),fill=O); return c
def hall():
    c,q=layer(70,42)
    box(q,(3,16,66,40),WALL); q.pieslice((8,0,61,34),180,360,fill=RED,outline=O); q.rectangle((8,16,61,18),fill=OR,outline=O)
    for x in (12,22,46,56): box(q,(x,19,x+3,38),CR,D)
    box(q,(28,21,42,40),BR,O); q.line((35,22,35,39),fill=O)
    q.ellipse((29,6,35,11),fill=CR,outline=O); q.line((35,8,35,2),fill=O); q.line((35,2,40,4),fill=O)
    q.rectangle((0,38,69,41),fill=SH,outline=O); box(q,(15,24,20,34),BL,D); box(q,(50,24,55,34),OR,D); return c
TOWN=[[mountain,university,station,library,hospital],[stadium,'school',park,'street','office'],[workshop,'home','shop',hall,'flat']]
OLD={'school':(26,12,85,49),'street':(112,31,181,66),'office':(210,14,262,66),'home':(26,86,79,128),'shop':(106,89,175,127),'flat':(205,88,273,127)}
def tree(w,h):
    c,q=layer(w+2,h+8); m=w//2
    q.rectangle((m-1,h-2,m+2,h+6),fill=BR,outline=O)
    q.ellipse((0,0,w,h),fill=G4,outline=O); q.ellipse((2,1,w-3,h-5),fill=G2); q.ellipse((3,2,w-6,h//2),fill=G3)
    p=c.load()
    for _ in range(w*h//9):
        x,y=random.randrange(2,w-2),random.randrange(2,h-1)
        if p[x,y][:3] in GRASS: p[x,y]=random.choice([G2,G4,G5])+(255,)
    return c
def bush():
    c,q=layer(15,10); q.ellipse((0,1,9,9),fill=G4,outline=O); q.ellipse((5,0,14,9),fill=G2,outline=O); q.ellipse((7,1,12,5),fill=G3); return c
def put(c,cx,bottom): im.paste(c,(int(cx-c.width/2),int(bottom-c.height)),c)
spots=[]
for r,row in enumerate(TOWN):
    for col,b in enumerate(row):
        c=cut(OLD[b],SKY if b in('office','school') else set()) if isinstance(b,str) else b()
        x,y=pos(col*3+1.5,r*2); spots.append((c,x,y-11))
        x0=x-CELL*1.5
random.seed(7)
def shade(c,x,bottom):
    d.ellipse((x-c.width/2,bottom-4,x+c.width/2,bottom+2),fill=G4)
for c,x,b in spots:
    for sx in (-1,1):
        if c.width<70 and random.random()<.75:
            t=tree(random.randint(12,16),random.randint(15,19)); put(t,x+sx*(c.width/2+3),b-7)
for c,x,b in spots: shade(c,x,b); put(c,x,b)
for c,x,b in spots:
    if c.width<67: put(bush(),x-c.width/2+2,b+1)
for x in (6,W-7):
    for y in (64,100,136,172,205): put(tree(random.randint(12,17),random.randint(15,20)),x+random.randint(-2,2),y+random.randint(-4,4))
for x in range(24,W-20,27): put(random.choice([tree(14,17),tree(16,18),bush()]),x+random.randint(-6,6),H+random.randint(6,10))

im.save(OUT,optimize=True)
