"""Prepare the neutral runway mesh from the CC0 MakeHuman core assets."""
from pathlib import Path
import numpy as np
from scipy.interpolate import PchipInterpolator as curve
from urllib.request import urlretrieve

work=Path('.work')
work.mkdir(exist_ok=True)
for f,p in [('base.obj','3dobjs/base.obj'),('female.target','targets/macrodetails/caucasian-female-young.target')]:
    if not (work/f).exists():
        urlretrieve('https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/'+p,work/f)
verts=[]
groups={}
for line in (work/'base.obj').read_text().splitlines():
    if line.startswith('v '): verts.append(list(map(float,line.split()[1:])))
    if line.startswith('g '): group=groups.setdefault(line.split()[1],[])
    if line.startswith('f '): group.append([int(i.split('/')[0])-1 for i in line.split()[1:]])
v=np.array(verts)
t=np.loadtxt(work/'female.target')
v[t[:,0].astype(int)]+=t[:,1:]
joints={k:v[np.unique(f)].mean(0) for k,f in groups.items() if k.startswith('joint-')}
faces=np.array(groups['body'])
v=v[:faces.max()+1]

from mesh import *
from scipy.spatial.transform import Rotation
from scipy.sparse import coo_matrix

def ease(x):
    x=clip(x,0,1)
    return x*x*(3-2*x)
def mix(a,b,t):return a+(b-a)*t[:,None]
def align(src,dst):
    return Rotation.align_vectors([dst],[src])[0].as_matrix().T

# Retarget the A pose into a relaxed catwalk pose with asymmetrical hands.
x,y,z=v.T
s=np.sign(x)
u=abs(x)
p=np.stack([u,y,z],1)
sh,el,wr=[joints['joint-l-'+i] for i in ['shoulder','elbow','hand']]
ns=np.array([1.55,4.61,.2])
ne=np.array([2.09,2.36,.16])
nw=np.array([2.85,.46,.58])
arm=(p-sh)@align(el-sh,ne-ns)+ns
hand=(p-el)@align(wr-el,nw-ne)+ne
limb=mix(arm,hand,ease((u-.8*y-.25)/1.25))
limb[:,0]+=.16*s*ease((3-limb[:,1])/3)
limb[:,2]+=.32*s*ease((3-limb[:,1])/3)
am=ease((u-(1.62+.13*(3.65-y)))/.53)
am=np.maximum(am,ease((u-1.13)/.97)*ease((y-3.55)/.8))
limb[:,2]-=ease((.76-limb[:,1])/.9)*.16
limb[:,0]+=ease((.82-limb[:,1])/.7)*clip(2.86-limb[:,0],0,.75)*.43
p=mix(p,limb,am)
# Long leg line, shifted weight and a slight turn of the head.
leg=ease((.1-y)/3)
p[:,0]-=leg*(.49+.103*clip(-y,0,7.6))
p[:,2]-=leg*(.15+.10*clip(-y,0,7.6)*s)
p[:,0]*=s
p[:,0]*=.89
p[:,2]=(p[:,2]-.34)*.84
p[:,1]+=np.minimum(y,0)*.15
p[:,0]+=.06*sin(p[:,1]*.64)
p[:,1]+=.16*ease((y-5)/.73)
neck=np.array([0,5.33,0])
p=mix(p,(p-neck)@Rotation.from_euler('yxz',[.09,-.085,-.025]).as_matrix()+neck,ease((y-5.18)/.7))
# Soften facial detail and shoulder joins into a resin cast.
i=faces.flatten()
j=np.roll(faces,1,axis=1).flatten()
A=coo_matrix((np.ones(len(i)),(i,j)),shape=(len(p),len(p))).tocsr()
weight=.20+.5*ease((y-3.6)/.6)*ease((5.8-y)/.4)+.36*ease((y-5.72)/.6)
for _ in range(4):p=mix(p,(A@p)/np.maximum(A.sum(axis=1).A,1),weight)
f=faces
# Smooth once by Catmull-Clark subdivision.
def subdiv(p,f):
    n=len(p)
    pair=np.stack([f,np.roll(f,-1,axis=1)],2).reshape(-1,2)
    e,ids=np.unique(np.sort(pair,axis=1),axis=0,return_inverse=True)
    ids=ids.reshape(f.shape)
    fc=p[f].mean(1)
    ec=p[e].mean(1)
    edges=ec*2
    np.add.at(edges,ids,fc[:,None,:])
    total=np.zeros_like(p)
    np.add.at(total,f,fc[:,None,:]+2*ec[ids])
    count=np.maximum(1,np.bincount(f.ravel(),minlength=n))[:,None]
    corners=p+(total/count-3*p)/count
    corners[count[:,0]<3]=p[count[:,0]<3]
    nf=np.stack([f,ids+n,np.broadcast_to((np.arange(len(f))+len(e)+n)[:,None],f.shape),np.roll(ids,1,axis=1)+n],-1).reshape(-1,4)
    return np.concatenate([corners,edges/4,fc]),nf
# Taper covered chest and wrists to keep fabric above the surface.
p[:,2]*=1-.23*ease((4.77-p[:,1])/.85)*ease((p[:,1]-3)/.68)*ease((1.68-abs(p[:,0]))/.51)
p,f=subdiv(p,f)
f=f[p[f,1].mean(1)>-8.46]
tri=f[:,[0,1,2,0,2,3]].reshape(-1,3)
# Omit hidden vertices including internal helper geometry.
idx,inv=np.unique(tri,return_inverse=True)
add('resin',p[idx],inv.reshape(-1,3))
for side in (-1,1):
    eye=joints['joint-l-eye']*np.array([side,1,1])
    eye=(eye-[0,0,.34])*[.89,1,.84]+[.06*sin(6.79*.64),.16,0]
    eye=(eye-neck)@Rotation.from_euler('yxz',[.09,-.085,-.025]).as_matrix()+neck
    bead('resin',eye-[0,.012,.02],[.163,.143,.155])
    # Moulded pointed pumps, raised arch, separate heel and outsole.
    X=side*.403+.047
    Z=-.192-.63*side
    loft('resin',[(-9.92,.26,.36,Z+1,X+side*.12),(-9.76,.33,.49,Z+.89,X+side*.11),(-9.46,.28,.47,Z+.56,X+side*.07),(-8.99,.25,.4,Z+.22,X),(-8.56,.232,.32,Z+.04,X),(-8.42,.225,.286,Z,X),(-8.20,.185,.22,Z,X)],32,16)
    def pump(a,t,rx,rz,x,y,z):
        return rx,rz,x+side*.14*(z+rz*cos(a)-Z),y,z,1
    loft('patent',[(-10.05,.01,.05,Z+1.12,X),(-10.02,.343,.7,Z+1.17,X),(-9.94,.37,.78,Z+1.17,X),(-9.8,.38,.67,Z+1.1,X),(-9.67,.357,.51,Z+.98,X),(-9.59,.308,.386,Z+.84,X)],48,14,pump)
    loft('patent',[(-9.79,.28,.41,Z+.92,X),(-9.44,.288,.40,Z+.45,X),(-9.23,.286,.42,Z+.15,X),(-9.03,.29,.43,Z+.11,X),(-8.84,.27,.41,Z+.09,X)],32,14,pump)
    loft('patent',[(-10.05,.043,.055,Z-.12,X),(-9.56,.048,.06,Z-.10,X),(-9.32,.104,.15,Z-.06,X),(-9.14,.27,.33,Z+.05,X)],20,10)
    # Earrings
    ear=np.array([side*.69,6.7,.01])
    ear=(ear-neck)@Rotation.from_euler('yxz',[.09,-.085,-.025]).as_matrix()+neck
    bead('gold',ear,[.067,.09,.065])
    bead('pearl',ear-[0,.149,0],[.076,.12,.076])

export('form')
for h in np.arange(-8.5,5.6,.5):
    row=p[(abs(p[:,1]-h)<.12)&(p[:,0]>0)]
    print(h,' '.join(' / '.join('%.2f'%i for i in [b[:,0].min(),b[:,0].max(),b[:,2].min(),b[:,2].max()]) for b in np.split(row[row[:,0].argsort()],np.where(np.diff(np.sort(row[:,0]))>.32)[0]+1) if len(b)))

