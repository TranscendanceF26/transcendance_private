import numpy as np,sys
from PIL import Image
def make(seed,R=300,ri=0.52,start=0.42):
    r=np.random.default_rng(seed);W,H=1000,700;cx,cy=R+30,H//2
    yy,xx=np.mgrid[0:H,0:W];d=np.hypot(xx-cx,yy-cy);ring=(d<=R)&(d>=R*ri)
    out=ring.copy();x0=int(cx+R*start)
    y=cy-R;band=True
    while y<cy+R:
        if band:
            h=int(r.integers(12,58));L=int(r.choice([0,30,60,110,170,230],p=[.1,.15,.2,.25,.2,.1]))
            dx=int(r.integers(-6,26))
            for k in range(h):
                if not(0<=y+k<H):continue
                row=ring[y+k]
                if not row[x0:].any():continue
                t=abs((k-(h-1)/2)/max(1,(h-1)/2))
                e=np.where(row)[0].max();l=int(L*(1-t**1.8));sh=int(dx*(1-t))
                seg=row.copy();seg[x0:]=False
                rr=np.roll(row,sh);rr[:x0]=False;seg|=rr
                seg[e+sh:e+sh+l]=True
                out[y+k]=seg
        else:
            h=int(r.integers(3,12))
            for k in range(h):
                if 0<=y+k<H:
                    xs=int(x0+r.integers(-40,60)); out[y+k,xs:]=False
        y+=h;band=not band
    ys,xs=np.where(out);return out[ys.min()-4:ys.max()+5,xs.min()-4:xs.max()+5]
for s in map(int,sys.argv[1:]):
    Image.fromarray(np.where(make(s),0,255).astype('uint8')).save(f'sn-{s}.png')
