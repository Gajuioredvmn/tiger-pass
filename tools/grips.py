"""Bake from repo root with Node, Blender 4, numpy and scipy."""
from pathlib import Path
import subprocess,tempfile,os
root=Path(__file__).resolve().parents[1]
tmp=tempfile.TemporaryDirectory()
os.chdir(tmp.name)
subprocess.run(['node',root/'tools/grips.mjs'],check=True)
subprocess.run(['blender','-b','-t','4','--factory-startup','--python-exit-code','1','--python',root/'tools/remesh.py'],check=True)
import numpy as np,json,struct
from scipy.spatial import cKDTree
with open(root/'data/grips72.bin','wb') as output:
 for k in ('leaf','lighter','smoker'):
  d=json.load(open(k+'72remesh.json'))
  original=json.load(open(k+'72.json'))
  v=np.array(d['v'])
  attr=np.array(original['attr']).reshape(-1,3)
  ds,ii=cKDTree(np.array(original['xyz']).reshape(-1,3)*1000).query(v,8)
  w=1/(ds+.2)**2;w/=w.sum(1)[:,None]
  val=(w[:,:,None]*attr[ii]).sum(1)
  val[:,2]=attr[ii[:,0],2]
  faces=np.array(d['f'],dtype='<u2')
  output.write(struct.pack('<HH',len(v),faces.size))
  output.write(np.rint(v*120).astype('<i2').tobytes())
  output.write(np.rint(val*[16000,32000,1]).astype('<i2').tobytes())
  output.write(faces.tobytes())

  if k!='lighter':
   # Transfer the spread pose onto the remeshed pinch without splitting the palm.
   spread=json.load(open('open72.json' if k=='leaf' else 'release72.json'))
   delta=(np.array(spread['xyz'])-np.array(original['xyz'])).reshape(-1,3)*1000
   offset=(w[:,:,None]*delta[ii]).sum(1)
   # Smooth the displacement, preserving the continuous wrist and finger webs.
   from scipy.sparse import csr_matrix
   a=faces.flatten()
   b=np.roll(faces,1,axis=1).flatten()
   ring=csr_matrix((np.ones(len(a)),(a,b)),shape=(len(v),len(v)))
   degree=np.maximum(1,ring.sum(axis=1).A)
   for _ in range(10):
    offset=.45*offset+.55*(ring@offset)/degree
   output.write(np.rint(offset*120).astype('<i2').tobytes())
