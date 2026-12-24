"""Usage: python tools/outpost-shops.py /path/to/outpost-game
Build only the street-facing layers of City8 shells, from
Gajuioredvmn/outpost-game f17952c21e1687ecd3aec435c95c549d0abdc72f.
Coordinates stored in millimetres, normals signed bytes, sRGB + material id.
"""
import json,numpy as np,sys,struct
from pathlib import Path
root=Path(sys.argv[1])/'assets/city8-v1200/shells'
def load(key):
 f=str(sorted(root.glob("*"+key+"*.json"))[0])
 b=open(f[:-4]+'bin','rb').read();a=json.load(open(f))
 for d in a['draws']:
  off=d['offset']
  def take(t,n,dim):
   nonlocal off
   z=np.frombuffer(b,t,count=n*dim,offset=off).reshape(-1,dim);off=(off+z.nbytes+3)//4*4;return z
  p,n,u,c=[take(t,d['vertices'],dim) for t,dim in [('i2',3),('i1',3),('i2',2),('u1',3)]]
  ix=take('u4' if d['index32'] else 'u2',d['indices']//3,3)
  yield d,p*a['quantum']+a['origin'],n,c,ix
buf=bytearray()
def add(a,kind):
 buf.extend(bytes(-len(buf)%4))
 desc=[kind,len(buf),a.size]
 buf.extend(a.astype(kind).tobytes())
 return desc
shops=[]
for key,width in [('coffeehouse',9.6),('breakfast',6),('hardware',8.4),('tea-takeaway',4.8),('bakehouse',7.2),('bookshop',4.8),('community-pharmacy',6),('laundry',7.2)]:
 parts=[];total=0
 for draw,p,n,c,ix in load(key):
  name=draw['material'].split('/')[-1].lower()
  if 'glass' in name or 'floor' in name:continue
  tri=p[ix]
  ix=ix[(tri[:,:,2].min(1)<2.8)&(tri[:,:,1].min(1)<3.9)&(tri[:,:,1].max(1)>.06)]
  if not len(ix):continue
  used,ids=np.unique(ix.ravel(),return_inverse=True)
  points=p[used].copy()
  points[:,2]=np.minimum(points[:,2],3.4)
  points[:,1]=np.minimum(points[:,1],4.1)
  mat=1 if 'brick' in name else 2 if 'oak' in name or 'wood' in name else 3 if any(k in name for k in ['steel','metal','aluminium']) else 4 if 'sign' in name or 'label' in name else 0
  rgb=np.array(list(bytes.fromhex(draw['color'][1:])))*np.power(c[used]/255.,.45)
  parts.append((np.round(points*1000),n[used],np.column_stack((rgb,np.full(len(used),mat))),ids+total))
  total+=len(used)
 assert total<65536
 shops.append([width,*[add(np.concatenate(ar),ty) for ar,ty in zip(zip(*parts),['i2','i1','u1','u2'])]])
header=json.dumps(shops,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
Path('data/outpost.bin').write_bytes(b'OP16'+struct.pack('<I',len(header))+header+buf)
