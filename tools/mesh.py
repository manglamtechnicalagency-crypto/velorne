"""Small indexed surface and binary glTF writer for the collection."""
import json,struct,subprocess
import numpy as np
from numpy import pi, sin,cos, exp,sqrt,abs,clip
from scipy.interpolate import PchipInterpolator as curve
from pathlib import Path
meshes={}
def add(mat,v,f,uv=None,shade=1):
    v=v.reshape(-1,3)
    if uv is None: uv=np.zeros((len(v),2))
    shade=np.broadcast_to(np.asarray(shade).reshape(-1),len(v))
    meshes.setdefault(mat,[]).append((v, f.reshape(-1,3),uv.reshape(-1,2),shade))
def grid(n,m):
    a,t=np.meshgrid(np.linspace(0,2*pi,n+1),np.linspace(0,1,m+1))
    return a,t
def patch(mat,a,t,x,y,z,w=1,h=1,shade=1,flip=False):
    k=np.arange(a.size).reshape(a.shape)[:-1,:-1].ravel()
    b=k+a.shape[1]
    f=np.stack([k,k+1,b,b,k+1,b+1],-1).reshape(-1,3)
    if flip:f=f[:,::-1]
    v=np.stack(np.broadcast_arrays(x,y,z),-1)
    add(mat,v,f,np.stack([a/(2*pi)*w,(1-t)*h],-1),shade)
def bead(mat,center,r,shade=1,n=16,m=10):
    a,t=grid(n,m)
    b=t*pi
    patch(mat,a,t,center[0]+r[0]*sin(a)*sin(b),center[1]-r[1]*cos(b),center[2]+r[2]*cos(a)*sin(b),shade=shade)
def loft(mat,rows,n=64,m=32,fn=None,w=3):
    # Profile rows contain height, width radius, depth radius and offsets.
    a,t=grid(n,m)
    p=np.array([list(row)+[0]*(5-len(row)) for row in rows])
    y=p[0,0]+(p[-1,0]-p[0,0])*t
    rx,rz,z,x=curve(p[:,0],p[:,1:])(y).transpose(2,0,1)
    shade=1
    if fn:rx,rz,x,y,z,shade=fn(a,t,rx,rz,x,y,z)
    patch(mat,a,t,x+rx*sin(a),y,z+rz*cos(a),w,(p[-1,0]-p[0,0])*.48,shade)
def export(name):
    out=Path('public/models')
    out.mkdir(parents=True,exist_ok=True)
    data=bytearray()
    gltf=dict(asset={'version':'2.0','generator':'Velorne Atelier'},scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[])
    def accessor(arr,typ):
        arr=np.ascontiguousarray(arr)
        i=len(gltf['accessors'])
        gltf['bufferViews'].append(dict(buffer=0,byteOffset=len(data),byteLength=arr.nbytes))
        data.extend(arr.tobytes())
        data.extend(bytes(-len(data)%4))
        acc=dict(bufferView=i,componentType={'f':5126,'H':5123,'I':5125,'B':5121}[arr.dtype.char],type=typ,count=len(arr))
        if typ=='VEC3':acc.update(min=arr.min(0).tolist(),max=arr.max(0).tolist())
        if arr.dtype.char=='B':acc['normalized']=True
        gltf['accessors'].append(acc)
        return i
    for i,(key,parts) in enumerate(meshes.items()):
        vs,fs,uvs,shades=zip(*parts)
        v=np.concatenate(vs).astype('<f')
        f=np.concatenate([f+offset for f,offset in zip(fs,np.cumsum([0]+[len(a) for a in vs]))])
        norm=np.zeros_like(v)
        tri=v[f]
        face=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
        for c in range(3):np.add.at(norm,f[:,c],face)
        # Smooth the duplicate UV seam vertices.
        _,inv=np.unique(np.round(v,5),axis=0,return_inverse=True)
        tmp=np.zeros_like(norm)
        np.add.at(tmp,inv.ravel(),norm)
        norm=tmp[inv.ravel()]
        norm/=np.maximum(np.linalg.norm(norm,axis=1)[:,None],1e-12)
        color=clip(np.concatenate(shades)[:,None]*255,0,255).astype('B')
        uv=np.concatenate(uvs).astype('<f')
        if len(f)>1200:
            ratio={'resin':.255,'lace':.53,'mist':.26,'print':.49,'sand':.24}.get(key,.25)
            tmp=Path('.work')
            tmp.mkdir(exist_ok=True)
            (tmp/'surface.bin').write_bytes(struct.pack('<I',len(v))+v.tobytes()+f.astype('<I').tobytes())
            subprocess.run(['node','tools/reduce.mjs',str(ratio)],check=True)
            f=np.fromfile(tmp/'reduced.bin',dtype='<I')
            idx,f=np.unique(f,return_inverse=True)
            v,norm,uv,color=v[idx],norm[idx],uv[idx],color[idx]
        attr=dict(POSITION=accessor(v,'VEC3'),NORMAL=accessor(norm,'VEC3'),TEXCOORD_0=accessor(uv,'VEC2'),COLOR_0=accessor(np.column_stack([color]*3+[np.full_like(color,255)]),'VEC4'))
        gltf['meshes'].append(dict(primitives=[dict(attributes=attr,indices=accessor(f.flatten().astype('<H' if len(v)<65536 else '<I'),'SCALAR'))]))
        gltf['nodes'].append(dict(mesh=i,name=key))
        gltf['scenes'][0]['nodes'].append(i)
    gltf['buffers']=[dict(byteLength=len(data))]
    meta=json.dumps(gltf,separators=(',',':')).encode()
    meta+=b' '*(-len(meta)%4)
    with open(out/(name+'.glb'),'wb') as file:
        file.write(struct.pack('<4sIII4s',b'glTF',2,len(meta)+len(data)+28,len(meta),b'JSON'))
        file.write(meta+struct.pack('<I4s',len(data),b'BIN\x00')+data)
    print(name,len(data))
    meshes.clear()


