"""Bake from repo root with Node, Blender 4, numpy and scipy."""
import json
import struct
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from scipy.sparse import csr_matrix, diags
from scipy.sparse.linalg import factorized
from scipy.spatial import cKDTree


def unit(v):
    return v / np.maximum(1e-8, np.linalg.norm(v, axis=1, keepdims=True))


def occlusion(v, faces):
    """Approximate cosine-weighted solid angle of nearby skin in each pose."""
    a, b, c = v[faces.T]
    crosses = np.cross(b-a, c-a)
    normals = np.zeros_like(v)
    for indices in faces.T:
        np.add.at(normals, indices, crosses)
    normals = unit(normals)
    # Deterministic area samples over the surface, independent of tessellation.
    area = np.linalg.norm(crosses, axis=1).cumsum()*.5
    count = 1300
    samples = np.searchsorted(area, (np.arange(count)+.5)*area[-1]/count)
    centers = ((a+b+c)/3)[samples]
    n = unit(crosses[samples])
    out = []
    for i in range(0, len(v), 256):
        d = centers[None,:,:] - v[i:i+256,None,:]
        d2 = np.einsum('ijk,ijk->ij', d, d)
        cos_a = np.maximum(0, np.einsum('ijk,ik->ij', d, normals[i:i+256]))
        cos_b = np.maximum(0, np.einsum('ijk,jk->ij', -d, n))
        weight = np.maximum(0, 1-d2/1400)**2 / (d2+12)**2
        out.extend((cos_a*cos_b*weight).sum(axis=1)*area[-1]/(count*np.pi))
    return np.minimum(1, out)


def articulate(v, ring, target):
    # Fit the bend to each vertex neighbourhood with local rotations.
    # This preserves cross sections at the curled tips and thumb web.
    i,j = ring.nonzero()
    edge = v[i]-v[j]
    degree = np.asarray(ring.sum(axis=1)).ravel()
    weight = .18
    solve = factorized((diags(degree+weight)-ring).tocsc())
    fitted = target.copy()
    for _ in range(11):
        r = fitted[i]-fitted[j]
        cov = np.zeros((len(v),3,3))
        np.add.at(cov,i,r[:,:,None]*edge[:,None,:])
        u,_,vt = np.linalg.svd(cov)
        u[:,:,2] *= np.sign(np.linalg.det(u@vt))[:,None]
        rotation = u@vt
        goal = target*weight
        np.add.at(goal,i,np.einsum('ijk,ik->ij',.5*(rotation[i]+rotation[j]),edge))
        fitted = solve(goal)
    return fitted


def bake(folder, name, output):
    def load(key):
        return json.loads((folder/(key+'.json')).read_text())
    d = load(name+'-mesh')
    original = load(name)
    v = np.array(d['v'])
    f = np.array(d['f'], dtype='<u2')
    assert v.size and f.size < 65536 and abs(v).max() < 273
    a = f.flatten()
    b = np.roll(f, 1, axis=1).flatten()
    ring = csr_matrix((np.ones(len(a)), (a,b)), shape=(len(v),len(v)))
    degree = np.maximum(1, ring.sum(axis=1).A)

    def smooth(values, iterations, factor=.55):
        for _ in range(iterations):
            values += factor*((ring@values)/degree-values)
        return values

    if name in ('leaf','smoker'):
        # Soften the thenar eminence without erasing the fingertip pads.
        wrist = np.clip((-v[:,0:1]-42)/33, 0, 1)
        v = smooth(v, 10, .39*wrist)
        # Blend the thumb saddle into the heel, leaving its distal pad intact.
        x,y,z = v.T
        heel = np.clip(1-((x+97)/37)**2-((y+7)/36)**2,0,1)
        v = smooth(v, 19, .56*heel[:,None])

    if name == 'cup':
        # Fit the pads against the cup after voxel smoothing. A small
        # flattening at contact keeps the plastic wall outside the skin.
        x,y,z = v.T
        radius = np.hypot(x,z)
        scale = np.maximum(1, (29.25+.092*y)/np.maximum(radius,.01))
        v[:,[0,2]] *= scale[:,None]

    xyz = np.array(original['xyz']).reshape(-1,3)*1000
    attr = np.array(original['attr']).reshape(-1,4)
    ds, ii = cKDTree(xyz).query(v, 8)
    w = 1/(ds+.2)**2
    w /= w.sum(1)[:,None]
    # Keep local crease/nail coordinates on their own side of a web.
    local = w * (attr[ii,2] == attr[ii[:,0],2,None])
    local /= local.sum(1)[:,None]
    val = (local[:,:,None]*attr[ii]).sum(1)
    val[:,2] = attr[ii[:,0],2]
    # The palm has its own folds. Do not interpolate a knuckle crease
    # between the palm loft's length coordinate and the finger bases.
    val[val[:,2] == 0,:2] = 0
    val[:,:2] = smooth(val[:,:2], 2, .3)
    val[:,3] = smooth(val[:,3].copy()[:,None], 2, .3).ravel()
    output.write(struct.pack('<HH', len(v), f.size))
    output.write(np.rint(v*120).astype('<i2').tobytes())
    output.write(np.rint(val*[16000,32000,1,32000]).astype('<i2').tobytes())
    output.write(f.tobytes())
    opened = v
    if name in ('leaf','smoker'):
        spread = load('open' if name == 'leaf' else 'release')
        delta = np.array(spread['xyz']).reshape(-1,3)*1000-xyz
        offset = smooth((w[:,:,None]*delta[ii]).sum(1), 8)
        if name == 'leaf':
            # The thumb moves away from a stationary palm. Diffuse its base
            # rotation across the thenar pad to avoid a step at the wrist.
            x,y,z = v.T
            web = np.clip((-x-49)/29,0,1)*np.clip((y+23)/25,0,1)
            offset = smooth(offset, 54, .62*web[:,None])
        opened = articulate(v, ring, v+offset)
        if name == 'leaf':
            # Broadening the thumb web compresses the outer edge. Redistribute
            # the ridge along the tangent from wrist to proximal joint.
            x,y,z = opened.T
            along = (x+119)+.92*y
            across = .92*(x+119)-y
            fade = np.clip((along+23)/19,0,1)*np.clip((81-along)/20,0,1)
            rim = np.clip(1-(z-10)**2/380,0,1)*np.clip((17-across)/10,0,1)
            amount = (across-1)*fade*rim/1.8464
            opened += amount[:,None]*[-.92,1,0]
            # Ease the stretched saddle into the index without smoothing
            # the pads or filling the opening between the fingers.
            x,y,z = opened.T
            saddle = np.clip(1-((x+67)/24)**2-((y-12)/17)**2,0,1)
            opened = smooth(opened, 19, (.56*saddle+.32*fade*rim)[:,None])
        offset = opened-v
        output.write(np.rint(offset*120).astype('<i2').tobytes())
    closed_ao = occlusion(v, f)
    open_ao = closed_ao if opened is v else occlusion(opened, f)
    ao = smooth(np.column_stack((closed_ao,open_ao)), 3)
    output.write(np.rint(ao*255).astype('u1').tobytes())


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[1]
    with tempfile.TemporaryDirectory() as temp:
        subprocess.run(['node',root/'tools/grips.mjs'],cwd=temp,check=True)
        subprocess.run(['blender','-b','-t','4','--factory-startup','--python-exit-code','1',
                        '--python',root/'tools/remesh.py'],cwd=temp,check=True)
        with (root/'data/grips77.bin').open('wb') as output:
            for key in ('leaf','lighter','smoker','cup'):
                bake(Path(temp), key, output)
