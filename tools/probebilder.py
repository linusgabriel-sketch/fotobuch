"""Gemalte Landschaften mit EXIF-Datum als Platzhalter für den Probeband: python3 -I tools/probebilder.py ziel"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter, ImageDraw
Z=sys.argv[1]; os.makedirs(Z,exist_ok=True)
def rausch(r,b,h,stufen):
    s=np.zeros((h,b))
    for i,n in enumerate(stufen):
        k=Image.fromarray((r.random((max(2,n*h//b+1),n+1))*255).astype('uint8')).resize((b,h),Image.BICUBIC); s+=np.asarray(k)/255/2**i
    return (s-s.min())/(s.max()-s.min())
F=lambda h:np.array([int(h[i:i+2],16) for i in (0,2,4)],float)
def verlauf(b,h,farben):
    t=np.linspace(0,1,h)*(len(farben)-1); i=np.minimum(t.astype(int),len(farben)-2); f=(t-i)[:,None]; c=np.array([F(x) for x in farben])
    return np.repeat((c[i]*(1-f)+c[i+1]*f)[:,None,:],b,1)
def szene(nr,art,b,h,pal):
    r=np.random.default_rng(nr); a=verlauf(b,h,pal[0]); yy,xx=np.mgrid[0:h,0:b]
    w=np.clip(rausch(r,b,h,[4,9,20,44])-.55,0,1)[...,None]*1.3; a=a*(1-w)+255*w*.95+a*0
    if art=='meer':
        ho=int(h*.55); sx,sy=b*.45,h*.47; d=np.hypot(xx-sx,yy-sy)/min(b,h); g=np.exp(-(d/.22)**2)[...,None]; a=a*(1-g*.7)+F('fff0c0')*g*.7; a[d<.05]=F('fffbe6')
        m=verlauf(b,h-ho,pal[1]); y=np.arange(h-ho)[:,None]/(h-ho); wl=np.sin((xx[ho:]+0)*18/b*(1+0*y)+rausch(r,b,h-ho,[5,11,60])*14)*.5+.5; st=np.sin(1/(y+.05)*9+rausch(r,b,h-ho,[3,40])*9)*.5+.5
        gl=np.exp(-((xx[ho:]-sx)/(b*(.05+.16*y)))**2)*(st>.45); m=m*(.82+.3*wl[...,None]*st[...,None]); m=m*(1-gl[...,None]*.7)+F('ffe3a8')*gl[...,None]*.7; a[ho:]=m
    if art in('berge','huegel'):
        n=6
        for i in range(n):
            l=np.zeros(b); x=np.linspace(0,1,b)
            for o in range(1,9): l+=np.sin(x*(2.3**(o*.8))*3+r.random()*9)/(1.75**o)
            k=h*(.42+.1*i)-l*h*(.09 if art=='berge' else .045); t=i/(n-1); c=F(pal[1][0])*(1-t)+F(pal[1][1])*t
            ma=yy>k[None,:]; tex=(.88+.24*rausch(r,b,h,[12,30,90]))[...,None]; a=np.where(ma[...,None],c*tex,a)
    a=np.clip(a+r.normal(0,3,(h,b,1)),0,255); im=Image.fromarray(a.astype('uint8'))
    if art=='stadt':
        d=ImageDraw.Draw(im); W=['fff3df','f2c14e','e07a5f','8ecae6','ffffff','f4a6a0']
        for z in range(9):
            u=h*(.34+z*.085); x=-r.random()*b*.1; g=b*(.07+z*.007)
            while x<b:
                B=g*(1+r.random()*.7); H=g*(.7+r.random()*.6); c=tuple(int(v) for v in F(W[r.integers(6)])*(.8+.025*z)); t=u-H+g*.5
                d.rectangle([x,t,x+B,h],fill=c); d.polygon([(x-g*.08,t),(x+B*.15,t-g*.32),(x+B*.85,t-g*.32),(x+B+g*.08,t)],fill=tuple(int(v) for v in F('c8502d')*(.85+.02*z)))
                for f in range(2+int(B>g*1.3)): d.rectangle([x+g*(.18+.42*f),t+g*.2,x+g*(.36+.42*f),t+g*.48],fill=(44,62,80))
                x+=B
    return im.filter(ImageFilter.GaussianBlur(.6))
P=[('meer',(['1c3f94','4f8fd0','ffb37a','ff8c4a'],['1f8a9a','06485c'])),('huegel',(['2b6cb0','a7d3f0','eaf6ff'],['9cc5a1','1f4d2b'])),('stadt',(['2f7fd1','a8d4f5'],None)),('berge',(['ff9e6d','ff7b89','ffd9a0'],['e88a8a','2b2a4c'])),
   ('meer',(['3b0f5e','a01f6b','ff6a3d','ffb347'],['a3305e','1d0f36'])),('berge',(['0f6fc5','8fd0ff','f3fbff'],['b7cfe3','16344f'])),('huegel',(['f7c873','fbe7c0'],['e0a458','5b3a1e'])),('stadt',(['ff9a6b','ffd9b0'],None))]
M=[(3024,4032),(4032,3024),(3024,4032),(4032,3024),(3024,4032),(3024,3024)]
for i in range(44):
    art,pal=P[(i*3+i//8)%8]; b,h=M[(i*5+i//6)%6]; e=Image.Exif(); zwei=i>=26; t=i-26 if zwei else i
    zeit=f"2026:{'09' if zwei else '06'}:{(10 if zwei else 3)+t//4:02d} {9+t%4*3:02d}:00:00"; e.get_ifd(0x8769)[0x9003]=zeit; e[0x132]=zeit
    szene(i+1,art,b//2,h//2,pal).resize((b,h),Image.BICUBIC).save(f'{Z}/{"b" if zwei else "a"}{i+1:02d}.jpg',quality=88,exif=e)
a=np.full((2016,1512,3),250.); a[1300:]=F('dfe9ee'); e=Image.Exif(); e.get_ifd(0x8769)[0x9003]='2026:06:03 07:00:00'
s=np.asarray(szene(99,'berge',1512,2016,(['ffffff','fdfdfd','f2f7fa'],['e9f1f6','9fb9c9']))); Image.fromarray(s).resize((3024,4032)).save(f'{Z}/a00hell.jpg',quality=90,exif=e)
