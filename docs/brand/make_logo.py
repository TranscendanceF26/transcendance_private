import numpy as np,sys
from PIL import Image
from scipy import ndimage as nd
def load(p,bold=4):
    a=np.array(Image.open(p).convert('L'))<128
    if bold:a=nd.binary_dilation(a,iterations=bold)
    ys,xs=np.where(a);a=a[ys.min():ys.max()+1,xs.min():xs.max()+1]
    pad=220;b=np.zeros((a.shape[0]+40,a.shape[1]+2*pad),bool);b[20:-20,pad:-pad]=a;return b,pad
def smooth(r,n,scale):
    t=np.arange(n);v=np.zeros(n)
    for f in (1/7,1/13,1/29,1/3.3):v+=np.sin(t*f*2*np.pi*r.uniform(.6,1.4)+r.uniform(0,6.3))*r.uniform(.4,1)
    return v/2*scale
def scrape(a,pad,seed,zones=3,amp=60,streaks=4,scratches=4):
    r=np.random.default_rng(seed);H,W=a.shape;out=a.copy();x0,x1=pad,W-pad
    for z in range(zones):
        cx=int(r.uniform(x0+.05*(x1-x0),x1-.05*(x1-x0)));cy=int(r.uniform(.35*H,.8*H));rx=int(r.uniform(.07,.15)*(x1-x0));ry=int(r.uniform(.16,.32)*H)
        dxs=smooth(r,2*ry+1,amp)
        y=cy-ry
        while y<cy+ry:
            g=int(r.choice([2,3,4,5,6,8]))
            gj=r.normal(0,10);hwj=r.uniform(.6,1.2);drop=r.random()<.35;q0=r.random();ql=int(r.integers(4,26))
            for k in range(g):
                yy=y+k
                if not 0<=yy<H:continue
                w=1-((yy-cy)/ry)**2
                if w<=0:continue
                hw=int(rx*np.sqrt(w)*hwj);s,e=max(0,cx-hw),min(W,cx+hw)
                dx=int(dxs[yy-(cy-ry)]+gj)
                src=np.arange(s,e)-dx;ok=(src>=0)&(src<W)
                seg=np.zeros(e-s,bool);seg[ok]=a[yy,src[ok]]
                # ragged ends: random dropouts
                if drop:
                    q=int(q0*max(1,e-s));seg[q:q+ql]=False
                out[yy,s:e]=seg|(out[yy,s:e]&(r.random(e-s)<.0))
            y+=g
    ys=np.where(a.any(1))[0];top,bot=ys.min(),ys.max()
    for _ in range(streaks):
        h=int(r.choice([3,4,6,8]));y=int(r.integers(top+10,bot-h));L=int(r.integers(80,230));side=r.choice([-1,1])
        for k in range(h):
            t=abs((k-(h-1)/2)/max(1,(h-1)/2));l=int(L*(1-t**1.5)*r.uniform(.6,1));row=out[y+k];idx=np.where(row)[0]
            if not len(idx):continue
            if side>0:e=idx.max();out[y+k,e:min(W,e+l)]=True
            else:s=idx.min();out[y+k,max(0,s-l):s]=True
    for _ in range(scratches):
        h=int(r.choice([2,3,4]));y=int(r.integers(top,bot-h));x=int(r.integers(x0,x1-200));L=int(r.integers(40,220))
        for k in range(h):
            t=abs((k-(h-1)/2)/max(1,(h-1)/2));l=int(L*(1-t**2));out[y+k,x+(L-l)//2:x+(L-l)//2+l]=False
    return out
if __name__=='__main__':
    a,pad=load(sys.argv[1])
    for s in map(int,sys.argv[3:]):Image.fromarray(np.where(scrape(a,pad,s),0,255).astype('uint8')).save(f'{sys.argv[2]}-{s}.png')
