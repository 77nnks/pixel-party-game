"""新しい9つの場所の背景 (仕様035)。横192、縦72。前からある背景と同じ色で描く。
使い方: python3 scripts/art/places.py src/ui/assets
"""
import random, sys, os
from PIL import Image, ImageDraw
OUT=sys.argv[1]
W,H=192,72
O=(76,47,51); D=(90,56,58); DB=(108,70,72); BR=(136,78,65); B2=(158,102,85); B3=(184,125,98)
WALL=(249,201,146); SH=(220,156,94); CR=(255,240,216); OR=(231,119,62); GL=(132,148,173); PU=(120,92,93)
G=(179,159,57); G2=(164,145,53); G3=(194,166,53); G4=(138,124,55); ROAD=(251,188,117); RED=(216,72,44); BL=(79,154,148)
P1=(229,131,120); P2=(248,158,98); P3=(255,196,120); Y=(255,217,138)
def new(c): im=Image.new('RGB',(W,H),c); return im,ImageDraw.Draw(im),im.load()
def sky(im,d,bottom,left=0,right=W-1,seed=1,hills=True):
    r=random.Random(seed)
    d.rectangle((left,0,right,bottom),fill=P2)
    d.rectangle((left,0,right,bottom//3),fill=P1); d.rectangle((left,bottom*3//4,right,bottom),fill=P3)
    for _ in range(max(3,(right-left)//12)):
        x=r.randint(left,max(left,right-10)); y=r.randint(2,max(3,bottom-8)); w=r.randint(8,22)
        d.rectangle((x,y,min(right,x+w),y+1),fill=P3 if y<bottom//2 else P2); d.rectangle((min(right,x+3),y-1,max(min(right,x+3),min(right,x+w-4)),y-1),fill=P3)
    if hills:
        h=6
        for x in range(left,right+1):
            h+=r.choice([-1,0,0,1]); h=max(3,min(11,h)); d.line((x,bottom-h,x,bottom),fill=PU)
            if h: d.point((x,bottom-h),fill=DB)
def grass(d,px,top,seed=2):
    r=random.Random(seed); d.rectangle((0,top,W,H),fill=G)
    for _ in range(700):
        x,y=r.randrange(W),r.randrange(top,H); c=r.choice([G2,G3,G2,G4])
        for k in range(r.randint(1,3)):
            if x+k<W: px[x+k,y]=c
def tree(d,x,base,w,h,seed=3):
    r=random.Random(seed+x)
    d.rectangle((x-2,base-8,x+2,base),fill=BR,outline=O)
    d.ellipse((x-w//2,base-h,x+w//2,base-6),fill=G4,outline=O); d.ellipse((x-w//2+2,base-h+1,x+w//2-4,base-11),fill=G2); d.ellipse((x-w//2+4,base-h+2,x+w//2-9,base-h//2-5),fill=G3)
    for _ in range(w*h//12): d.point((r.randint(x-w//2+3,x+w//2-3),r.randint(base-h+4,base-9)),fill=r.choice([G4,G2,G3]))
def box(d,a,f,o=O): d.rectangle(a,fill=f,outline=o)
def floor(d,top,a=B3,b=B2):
    d.rectangle((0,top,W,H),fill=a); d.line((0,top,W,top),fill=O)
    for i,y in enumerate((top+4,top+9,top+15,top+22)): 
        d.line((0,y,W,y),fill=b)
        for x in range((i*13)%24,W,24): d.line((x,y,x,min(H,y+4)),fill=b)
def window(im,d,l,t,r,b,seed):
    s=Image.new('RGB',(r-l+1,b-t+1)); sd=ImageDraw.Draw(s); sky(s,sd,b-t,0,r-l,seed); im.paste(s,(l,t))
    d.rectangle((l-1,t-1,r+1,b+1),outline=O); d.rectangle((l-2,t-2,r+2,b+2),outline=BR); d.line(((l+r)//2,t,(l+r)//2,b),fill=BR)
def mountain():
    im,d,px=new(P2); sky(im,d,44,seed=5,hills=False)
    for pts,c in (([(-10,60),(22,20),(40,38),(62,10),(100,60)],PU),([(80,60),(118,24),(136,36),(164,8),(206,60)],PU)): d.polygon(pts,fill=c,outline=O)
    d.polygon([(62,11),(52,24),(58,22),(63,27),(68,21),(74,25)],fill=CR); d.polygon([(164,9),(153,23),(160,20),(165,26),(170,20),(177,24)],fill=CR)
    d.polygon([(62,27),(74,26),(99,59),(66,59)],fill=DB); d.polygon([(165,26),(177,25),(204,59),(170,59)],fill=DB)
    for x in range(0,W,9): d.ellipse((x-4,46-(x*7%5),x+8,60),fill=G4,outline=O)
    grass(d,px,54); d.polygon([(70,72),(88,55),(100,55),(126,72)],fill=ROAD); 
    d.rectangle((22,38,24,60),fill=BR,outline=O); box(d,(8,36,40,46),SH); d.polygon([(40,36),(46,41),(40,46)],fill=SH,outline=O); d.line((13,40,34,40),fill=BR); d.line((13,43,28,43),fill=BR)
    for x,y in ((150,60),(160,63),(172,59)): d.ellipse((x,y,x+10,y+6),fill=PU,outline=O); d.line((x+3,y+1,x+6,y+1),fill=GL)
    return im
def university():
    im,d,px=new(WALL); d.rectangle((0,0,W,3),fill=BR); d.rectangle((0,44,W,56),fill=SH)
    box(d,(50,8,142,38),(74,96,84),O); d.rectangle((48,6,144,8),fill=BR,outline=O); d.rectangle((48,38,144,40),fill=BR,outline=O)
    for a in (((58,15),(74,15)),((58,19),(84,19)),((58,23),(70,23)),((96,14),(130,14)),((100,30),(124,30))): d.line((*a[0],*a[1]),fill=CR)
    d.ellipse((92,18,104,30),outline=CR); d.line((98,18,120,30),fill=Y); d.line((112,16,112,30),fill=CR)
    window(im,d,8,8,34,34,3); window(im,d,157,8,183,34,4)
    floor(d,56)
    box(d,(4,46,187,51),B3); d.rectangle((6,51,186,60),fill=B2,outline=O)
    for x in range(24,186,22): d.line((x,52,x,59),fill=BR)
    for x in (18,60,146): box(d,(x,43,x+10,46),CR,O); d.line((x+5,43,x+5,46),fill=SH)
    return im
def library():
    im,d,px=new(WALL); r=random.Random(9); d.rectangle((0,0,W,3),fill=BR)
    def shelf(l,rr):
        box(d,(l,4,rr,52),BR)
        for y in (6,18,30,42):
            d.rectangle((l+2,y,rr-2,y+8),fill=D); x=l+3
            while x<rr-4:
                w=r.choice([2,2,3]); h=r.randint(5,8); d.rectangle((x,y+8-h,x+w-1,y+8),fill=r.choice([RED,BL,CR,Y,OR,GL,(111,154,74),B3])); x+=w+r.choice([0,0,0,1])
            d.line((l+1,y+9,rr-1,y+9),fill=SH); 
    shelf(4,58); shelf(134,187); window(im,d,68,8,124,36,8); floor(d,52)
    box(d,(38,46,154,51),SH); d.rectangle((44,51,48,64),fill=BR,outline=O); d.rectangle((144,51,148,64),fill=BR,outline=O)
    d.polygon([(120,46),(126,42),(132,44),(138,42),(144,46)],fill=CR,outline=O); d.rectangle((52,40,60,45),fill=RED,outline=O); d.rectangle((54,37,63,40),fill=BL,outline=O)
    d.line((96,46,96,38),fill=O); d.polygon([(90,38),(102,38),(99,33),(93,33)],fill=(111,154,74),outline=O); return im
def hospital():
    im,d,px=new(CR); d.rectangle((0,0,W,3),fill=GL); d.rectangle((0,40,W,54),fill=(222,232,226)); d.line((0,40,W,40),fill=BL)
    window(im,d,60,8,116,34,12); floor(d,54,(214,206,196),(190,180,172))
    box(d,(128,40,186,50),(255,250,240)); d.rectangle((126,30,129,60),fill=GL,outline=O); d.rectangle((185,36,188,60),fill=GL,outline=O); box(d,(130,35,146,42),(255,255,255)); d.rectangle((148,40,185,49),fill=BL,outline=O); d.line((148,43,185,43),fill=(120,190,182))
    d.line((122,6,122,54),fill=O); d.line((118,6,126,6),fill=O); d.rectangle((119,8,124,16),fill=GL,outline=O)
    box(d,(8,24,42,54),(255,250,240)); d.line((25,25,25,53),fill=O); 
    for x in (11,28): box(d,(x,27,x+11,37),GL,D)
    box(d,(16,8,34,20),(255,255,255)); d.rectangle((24,10,26,18),fill=RED); d.rectangle((21,13,29,15),fill=RED)
    d.rectangle((9,41,24,42),fill=GL); d.rectangle((26,41,41,42),fill=GL); return im
def station():
    im,d,px=new(P2); sky(im,d,42,seed=14)
    d.rectangle((0,0,W,7),fill=B2,outline=O)
    for x in range(0,W,8): d.line((x,1,x,6),fill=BR)
    box(d,(-2,20,150,48),CR); d.rectangle((0,38,149,41),fill=OR)
    for x in range(8,146,28): box(d,(x,24,x+16,34),GL,O); d.line((x+8,24,x+8,34),fill=O)
    box(d,(122,23,133,47),B3); d.line((127,24,127,46),fill=O); d.rectangle((134,36,149,41),fill=RED); d.rectangle((143,43,148,45),fill=Y); d.line((-2,48,150,48),fill=O)
    d.rectangle((0,49,W,53),fill=D); d.rectangle((0,54,W,H),fill=(198,180,160)); d.line((0,54,W,54),fill=O); d.rectangle((0,56,W,58),fill=Y)
    for x in range(0,W,16): d.line((x,60,x-6,72),fill=(176,158,142))
    for x in (26,166): d.rectangle((x,7,x+4,58),fill=GL,outline=O)
    box(d,(80,9,112,17),(255,250,240)); d.rectangle((82,14,110,15),fill=BL); d.line((86,11,106,11),fill=O); d.line((84,7,84,9),fill=O); d.line((108,7,108,9),fill=O)
    d.ellipse((150,9,162,21),fill=CR,outline=O); d.line((156,12,156,15,159,15),fill=O); return im
def stadium():
    im,d,px=new(P2); sky(im,d,16,seed=17,hills=False); r=random.Random(18)
    d.rectangle((0,16,W,44),fill=B2,outline=O)
    for y in range(18,44,4):
        d.line((0,y+2,W,y+2),fill=BR)
        for x in range((y%3),W,4):
            if r.random()<.85: d.rectangle((x,y,x+1,y+1),fill=r.choice([RED,BL,CR,Y,OR,GL,P1,WALL]))
    for x in (30,158): d.line((x,2,x,16),fill=O); box(d,(x-9,1,x+9,8),PU); [d.rectangle((x-7+i*4,3,x-5+i*4,5),fill=Y) for i in range(4)]
    box(d,(72,4,118,17),D); d.line((78,8,96,8),fill=Y); d.line((78,12,110,12),fill=OR); d.rectangle((102,7,111,9),fill=Y)
    d.rectangle((0,44,W,49),fill=CR,outline=O); 
    for x in range(6,W,30): d.rectangle((x,46,x+14,47),fill=r.choice([RED,BL,OR]))
    d.rectangle((0,50,W,H),fill=OR)
    for y in (54,59,65): d.line((0,y,W,y),fill=CR)
    return im
def park():
    im,d,px=new(P2); sky(im,d,40,seed=21)
    for x in range(0,W,14): d.ellipse((x-6,32-(x*5%4),x+12,52),fill=G4,outline=O)
    grass(d,px,44); d.polygon([(0,64),(192,58),(192,70),(0,72)],fill=ROAD)
    tree(d,16,58,34,46); tree(d,178,56,32,44)
    d.line((44,58,52,22),fill=O,width=2); d.line((60,58,52,22),fill=O,width=2); d.line((52,22,92,22),fill=O,width=2); d.line((84,58,92,22),fill=O,width=2); d.line((100,58,92,22),fill=O,width=2)
    for x in (60,76): d.line((x,23,x,46),fill=D); d.line((x+8,23,x+8,46),fill=D); d.rectangle((x-1,46,x+9,48),fill=RED,outline=O)
    d.polygon([(118,24),(124,24),(152,56),(143,56)],fill=OR,outline=O); d.line((114,22,114,57),fill=O,width=2); d.line((121,24,121,57),fill=O,width=2)
    for y in range(28,56,6): d.line((114,y,121,y),fill=O)
    d.rectangle((112,17,124,23),fill=BL,outline=O); return im
def workshop():
    im,d,px=new(B3); r=random.Random(25)
    for x in range(0,W,12): d.line((x,0,x,50),fill=B2)
    d.rectangle((0,0,W,4),fill=BR,outline=O); window(im,d,74,9,118,32,26)
    box(d,(10,10,60,34),SH)
    d.line((16,14,16,28),fill=GL,width=2); d.rectangle((13,12,19,15),fill=PU,outline=O); d.line((26,13,26,22),fill=BR,width=2); d.polygon([(24,22),(28,22),(27,30),(25,30)],fill=GL,outline=O)
    d.polygon([(34,14),(52,14),(52,18),(36,20)],fill=GL,outline=O); d.rectangle((50,12,56,19),fill=RED,outline=O); d.ellipse((36,23,45,32),outline=O,fill=Y); d.ellipse((39,26,42,29),fill=SH,outline=O)
    for i,x in enumerate(range(134,180,6)): d.rectangle((x,8+(i*5%9),x+3,48),fill=(WALL,SH,ROAD)[i%3],outline=O)
    floor(d,52,SH,B3); box(d,(20,44,172,50),B2); d.rectangle((28,50,34,66),fill=BR,outline=O); d.rectangle((158,50,164,66),fill=BR,outline=O)
    d.rectangle((40,38,54,43),fill=WALL,outline=O); d.rectangle((44,34,50,38),fill=WALL,outline=O); d.rectangle((132,37,140,43),fill=RED,outline=O); d.line((134,36,138,36),fill=O)
    d.rectangle((144,40,156,43),fill=GL,outline=O)
    for _ in range(30): d.point((r.randint(20,170),r.randint(54,70)),fill=WALL)
    return im
def hall():
    im,d,px=new(D); d.rectangle((0,0,W,H),fill=(66,44,60))
    d.polygon([(60,0),(84,0),(120,56),(44,56)],fill=(120,84,84)); d.polygon([(108,0),(132,0),(148,56),(72,56)],fill=(140,98,88))
    d.polygon([(84,0),(108,0),(122,56),(68,56)],fill=(168,122,98))
    for x in list(range(0,38,6))+list(range(154,192,6)):
        d.rectangle((x,0,x+5,58),fill=RED); d.line((x,0,x,58),fill=(150,44,36)); d.line((x+3,0,x+3,58),fill=OR)
    d.line((37,0,37,58),fill=O); d.line((154,0,154,58),fill=O); d.rectangle((0,0,W,8),fill=RED,outline=O)
    for x in range(0,W,14): d.pieslice((x,2,x+13,15),0,180,fill=RED,outline=O); d.line((x+3,10,x+10,10),fill=Y)
    d.rectangle((0,57,W,H),fill=B3,outline=O)
    for y in (61,66): d.line((0,y,W,y),fill=B2)
    for x in range(10,W,20): d.line((x,58,x-4,72),fill=B2)
    d.polygon([(118,56),(148,56),(148,38),(138,34),(124,38),(118,46)],fill=(46,36,46),outline=O); d.rectangle((118,46,132,49),fill=CR,outline=O); d.line((122,49,122,58),fill=O); d.line((144,56,144,60),fill=O)
    d.line((60,34,60,58),fill=GL); d.ellipse((57,29,63,35),fill=GL,outline=O); d.line((56,59,64,59),fill=O); return im
names={'mountain':mountain,'university':university,'library':library,'hospital':hospital,'station':station,'stadium':stadium,'park':park,'workshop':workshop,'hall':hall}
for name,f in names.items():
    f().quantize(48,dither=0).save(os.path.join(OUT,name+'.png'),optimize=True)
