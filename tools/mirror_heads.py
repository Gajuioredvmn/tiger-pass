"""blender -b --python-exit-code 1 -P tools/mirror_heads.py -- /path/to/cast

Bake rest-space Blender head parts into one indexed draw per driver.
Keep the eyelid, gaze, brow, jaw and slipstream shape keys independent.
"""
from pathlib import Path
import gzip
import json
import struct
import sys

import bpy
import numpy as np

out = Path(__file__).resolve().parents[1] / 'data/mirror'
out.mkdir(parents=True, exist_ok=True)
root = Path(sys.argv[sys.argv.index('--') + 1])


def export(driver):
    bpy.ops.wm.open_mainfile(filepath=str(root / (driver + '.blend')), load_ui=False)
    arrays = {key: [] for key in ('position', 'normal', 'paint', 'lids', 'jaw', 'motion', 'index')}
    count = 0
    for obj in bpy.context.scene.objects:
        collar = obj.name in ('Neck', 'Rib collar', 'Shoulder yoke', 'Neck piping')
        if obj.type != 'MESH' or (obj.parent_bone != 'Head' and not collar) or obj.hide_render:
            continue
        mesh = obj.data
        mesh.calc_loop_triangles()
        keys = mesh.shape_keys.key_blocks if mesh.shape_keys else {}
        verts = keys[0].data if keys else mesh.vertices
        pos = np.array([v.co[:] for v in verts])
        normals = np.array([v.normal[:] for v in mesh.vertices])

        def blend(name):
            if name not in keys:
                return np.zeros_like(pos)
            return np.array([v.co[:] for v in keys[name].data]) - pos

        # A vertex may blink and speak simultaneously. The third morph
        # slot is shared between accessories, pupils and brow meshes.
        kind = next((j for j, k in enumerate(('Gaze', 'Brow', 'Slipstream'), 1) if k in keys), 0)
        delta = blend(('', 'Gaze', 'Brow', 'Slipstream')[kind])
        for mat in mesh.materials:
            tris = [f.vertices[:] for f in mesh.loop_triangles if mesh.materials[f.material_index] == mat]
            if collar:
                tris = [tri for tri in tris if min(pos[k, 2] for k in tri) > 1.35]
            if not tris:
                continue
            used, idx = np.unique(np.asarray(tris).ravel(), return_inverse=True)
            color = np.array(mat.diffuse_color[:3]) ** (1 / 2.2)
            arrays['paint'].append(np.tile([*np.rint(255 * color), kind], (len(used), 1)).astype('u1'))
            rest = pos[used] - [0, 0, 1.635]
            assert np.abs(rest).max() < .32767
            arrays['position'].append(np.rint(rest * 100000).astype('<i2'))
            arrays['normal'].append(np.rint(normals[used] * 127).astype('i1'))
            for attr, diff in [('lids', blend('Blink')), ('jaw', blend('Jaw')), ('motion', delta)]:
                arrays[attr].append(np.clip(np.rint(diff[used] * 4000), -127, 127).astype('i1'))
            arrays['index'].append((idx + count).astype('<u2'))
            count += len(used)
    assert 0 < count < 65536
    chunks = bytearray()
    layout = dict(driver=driver)
    for key, parts in arrays.items():
        a = np.concatenate(parts)
        layout[key] = [a.dtype.str[1:], len(chunks), a.size]
        chunks.extend(a.tobytes())
    header = json.dumps(layout, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    block = struct.pack('<4sI', b'FACE', len(header)) + header + chunks
    (out / (driver + '.bin')).write_bytes(gzip.compress(block, mtime=0))
    print(driver, count, 'vertices')


for role in ('tsubame', 'shihu', 'kitsune', 'mikado', 'rusa', 'okami'):
    export(role)
