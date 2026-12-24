# prints the art on old newsprint: misregistered plates, thin ink, yellowed paper, folds, foxing
import numpy as np
from PIL import Image, ImageFilter
r=np.random.default_rng(3); W,H=1000,1350; M=52; PW,PH=W+2*M,H+2*M+14
def noise(s,seed):
    q=np.random.default_rng(seed); im=Image.fromarray((q.random((PH//s+2,PW//s+2))*255).astype('uint8')).resize((PW,PH),Image.BICUBIC); return np.asarray(im).astype(np.float32)/255
art=Image.open('art.png').convert('RGB'); page=Image.new('RGB',(PW,PH),'white'); page.paste(art.rotate(.25,Image.BICUBIC,fillcolor='white'),(M,M))
a=np.asarray(page).astype(np.float32)/255
a[...,0]=np.roll(a[...,0],(1,2),(0,1)); a[...,2]=np.roll(a[...,2],(-1,-2),(0,1))   # plates don't line up
a=np.asarray(Image.fromarray((a*255).astype('uint8')).filter(ImageFilter.GaussianBlur(.6))).astype(np.float32)/255
cloud=.5*noise(160,1)+.3*noise(50,2)+.2*noise(14,4); fibre=noise(2,5); fine=r.random((PH,PW)).astype(np.float32)
paper=np.array([.93,.80,.60])*(0.93+.13*cloud+.05*(fibre-.5))[...,None]
yy,xx=np.mgrid[0:PH,0:PW]; edge=np.minimum(np.minimum(xx,PW-xx),np.minimum(yy,PH-yy))
paper*=(1-.26*np.exp(-edge/45)*(.6+.8*cloud))[...,None]*np.array([1,.98,.93])**(np.exp(-edge/70)*1.5)[...,None]
thin=np.clip(.90-.16*(fibre>.62)*fine-.10*cloud,0,1)[...,None]                 # ink soaks in unevenly
out=paper*(1-thin*(1-a))
out=np.maximum(out,np.array([.135,.105,.12])*(.85+.4*cloud)[...,None])         # old black is brown
folds=np.zeros((PH,PW),np.float32)
def fold(d,w=1.6,strength=1): 
    global folds,out
    breaks=noise(9,int(abs(d[0,0])*7)%97)>.36
    core=np.exp(-(d/w)**2)*breaks*strength; out=out*(1-core[...,None]*.75)+np.array([.90,.80,.64])*core[...,None]*.75
    out*=(1+.055*np.tanh(d/14)*np.exp(-(d/40)**2))[...,None]
fold(yy-PH*.503-3*np.sin(xx/170)); fold(xx-PW*.497-2*np.sin(yy/210),1.4,.85)
fold((PW-xx)+(PH-yy)*.8-120,1.5,.8); fold(xx+yy*.9-(110),1.3,.7)
for _ in range(60):
    x,y,s=r.integers(0,PW),r.integers(0,PH),r.random()*4+1.5; k=np.exp(-((xx-x)**2+(yy-y)**2)/s**2/2)*.28*r.random(); out*=1-k[...,None]*np.array([.4,.7,1])
img=Image.fromarray((np.clip(out,0,1)*255).astype('uint8')); img.save('poster.png'); img.save('poster.webp',quality=82,method=6)
