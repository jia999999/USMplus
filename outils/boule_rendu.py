# Boule USM (laiton chromé, 25 mm, trous M8 à chanfrein), rendue par calcul : vue de la droite et d'en haut, comme les dessins
import numpy as np, sys
from PIL import Image
S,A=160,6; n=S*A
u,v=np.meshgrid((np.arange(n)+.5)/n*2-1, 1-(np.arange(n)+.5)/n*2); r2=u*u+v*v; ins=r2<1; w=np.sqrt(np.clip(1-r2,0,1))
norm=lambda a:a/np.linalg.norm(a); V=norm(np.array([.32,.235,-1.])); X=norm(np.array([1,0,.32])); Y=np.cross(X,V); Y=Y if Y[1]>0 else -Y
N=u[...,None]*X+v[...,None]*Y+w[...,None]*V
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def env(R):
    y=R[...,1]; x=R[...,0]; z=R[...,2]; az=np.arctan2(x,-z)
    sol=.66-.24*ss(-.75,-.05,y); ciel=.50+.36*ss(.12,.75,y)+.1*ss(.7,1,y)
    L=np.where(y<0,sol,ciel); L=L*(1-ss(-.16,-.02,y)*(1-ss(.10,.26,y)))+.24*(ss(-.16,-.02,y)*(1-ss(.10,.26,y)))
    box=lambda a0,a1,e0,e1,f:ss(a0-f,a0+f,az)*(1-ss(a1-f,a1+f,az))*ss(e0-f,e0+f,y)*(1-ss(e1-f,e1+f,y))
    L=L+(1.0-L)*box(-1.25,-.35,.34,.86,.05); L=L+(.97-L)*.8*box(1.15,1.6,.2,.8,.05); L=L+(.9-L)*.55*box(2.2,2.9,-.1,.7,.08);
    chaud=np.where(y<0,1,0)[...,None]*np.array([.012,.004,-.018])+np.where(y>=0,1,0)[...,None]*np.array([-.012,.0,.012])
    return np.clip(L[...,None]+chaud,0,1)
def rendu(trous):
    R=2*(N@V)[...,None]*N-V; c=env(R)*.97; c*= (.80+.20*ss(.0,.35,w))[...,None]
    for ax in trous:
        ax=np.array(ax,float); d=N@ax; ro=np.sqrt(np.clip(1-d*d,0,1)); a,b=.285,.365      # rayon du filetage et du chanfrein
        dans=(d>0)&(ro<b)
        # chanfrein : cône, normale entre l'axe et le centre
        rad=N-d[...,None]*ax; rad/=np.maximum(1e-6,np.linalg.norm(rad,axis=-1))[...,None]; nc=(ax-rad)/np.sqrt(2); cc=env(2*(nc@V)[...,None]*nc-V)*.92+.05
        # dans le trou : le rayon descend jusqu'à la paroi
        dv=-V; da=dv@ax; dp=dv-da*ax; P=N*1.; pa=(P@ax); pp=P-pa[...,None]*ax
        q=dp@dp+1e-9; h=pp@dp; k=(pp*pp).sum(-1)-a*a; t=(-h+np.sqrt(np.clip(h*h-q*k,0,None)))/q; prof=np.clip(pa+0-(pa+t*da),0,3); hit=pp+t[...,None]*dp; ni=-hit/a
        fil=.5+.5*np.sin(prof*2*np.pi/.085); lum=np.clip(ni@norm(np.array([.3,.9,-.6])),0,1)
        ci=((.13+.6*lum*np.exp(-prof*2.0))*(.45+.75*fil))[...,None]*np.array([1,.99,.97])
        ci*=np.exp(-prof*.9)[...,None]
        t1=ss(a-.012,a+.012,ro)[...,None]; dedans=ci*(1-t1)+cc*t1; t2=ss(b-.012,b+.004,ro)[...,None]
        c=np.where((d>0)[...,None],dedans*(1-t2)+c*t2,c); bord=np.exp(-((ro-b)/.018)**2)*(d>0); c=c*(1-.45*bord[...,None])
    al=ins.astype(float); im=np.concatenate([c*al[...,None],al[...,None]],-1).reshape(S,A,S,A,4).mean((1,3)); al=im[...,3:]; rgb=np.where(al>0,im[...,:3]/np.maximum(al,1e-6),0)
    return Image.fromarray((np.concatenate([np.clip(rgb,0,1),al],-1)*255+.5).astype('uint8'))
H,D,F=(0,1,0),(1,0,0),(0,0,-1); o=Image.new('RGB',(8*330,340),(222,220,214))
for i,(nom,t) in enumerate([('f',[F]),('fh',[F,H]),('fd',[F,D]),('fhd',[F,H,D]),('a',[]),('ah',[H]),('ad',[D]),('ahd',[H,D])]):
    im=rendu(t); im.save(sys.argv[1]+f'/boule-{nom}.webp',quality=88,method=6); b=im.resize((320,320),3); o.paste(b,(i*330+5,10),b)
