# Kontaktbogen: python3 -I tools/bogen.py ziel.png hoehe bild...
import sys
from PIL import Image
z,h,*b=sys.argv[1:]; h=int(h); Image.MAX_IMAGE_PIXELS=None
i=[]
for x in b:
    im=Image.open(x).convert('RGB'); i.append(im.resize((im.width*h//im.height,h)))
zeilen=[[]]
for x in i:
    if sum(y.width+8 for y in zeilen[-1])+x.width>2000 and zeilen[-1]: zeilen.append([])
    zeilen[-1].append(x)
B=max(sum(y.width+8 for y in r) for r in zeilen); s=Image.new('RGB',(B,(h+8)*len(zeilen)),'#c33')
for n,r in enumerate(zeilen):
    x=0
    for y in r: s.paste(y,(x,n*(h+8))); x+=y.width+8
s.save(z)
