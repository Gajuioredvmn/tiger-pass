"""blender -b --python-exit-code 1 -P tools/mirror_heads.py -- /path/to/cast

Bake Study 10 rest-space Blender head parts into one indexed draw per driver.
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


def reduce_part(obj):
    """Collapse the dense brush meshes with their paint and motion attached."""
    mesh = obj.data
    n = len(mesh.vertices)
    keys = mesh.shape_keys.key_blocks if mesh.shape_keys else {}
    pos = np.empty(3*n, 'f')
    (keys[0].data if keys else mesh.vertices).foreach_get('co', pos)
    pos = pos.reshape(-1, 3)
    mesh.calc_loop_triangles()
    tri = np.empty(3*len(mesh.loop_triangles), 'i')
    mesh.loop_triangles.foreach_get('vertices', tri)
    tri = tri.reshape(-1, 3)
    # Leave a margin for head pitch, tilt and lateral glances.
    keep = (pos[:, 2] > 1.50) & (pos[:, 2] < 1.742) & (pos[:, 0] > -.083)
    tri = tri[keep[tri].any(axis=1)]
    if not len(tri):
        return
    color = np.empty(4*n, 'f')
    mesh.color_attributes['Pigment'].data.foreach_get('color', color)
    values = {'color': color.reshape(-1, 4)[:, :3]}
    motion = next((key for key in ('Gaze', 'Brow', 'Wind', 'Attention', 'Corners') if key in keys), None)
    for slot, key in [('lids', 'Blink'), ('jaw', 'Jaw'), ('motion', motion)]:
        if key and key in keys:
            v = np.empty(3*n, 'f')
            keys[key].data.foreach_get('co', v)
            values[slot] = v.reshape(-1, 3) - pos

    # Evaluate a temporary mesh in rest space. Blender transfers the
    # custom point attributes along the same edge collapses as positions.
    part = bpy.data.meshes.new('Mirror part')
    part.from_pydata(pos.tolist(), [], tri.tolist())
    for slot, value in values.items():
        attr = part.attributes.new(slot, 'FLOAT_VECTOR', 'POINT')
        attr.data.foreach_set('vector', value.ravel())
    temp = bpy.data.objects.new('Mirror LOD', part)
    bpy.context.scene.collection.objects.link(temp)
    if n > 1200 and obj.name != 'Glasses':
        dec = temp.modifiers.new('Mirror', 'DECIMATE')
        dec.ratio = .24 if n < 6000 else .19
        if obj.name.startswith('Brush'):
            dec.ratio = .28
    evaluated = temp.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    evaluated.calc_loop_triangles()
    ix = np.empty(3*len(evaluated.loop_triangles), 'i')
    evaluated.loop_triangles.foreach_get('vertices', ix)
    used, idx = np.unique(ix, return_inverse=True)
    def read(data, key):
        a = np.empty(len(data)*3, 'f')
        data.foreach_get(key, a)
        return a.reshape(-1, 3)[used]
    p = read(evaluated.vertices, 'co')
    normal = read(evaluated.vertices, 'normal')
    for slot in values:
        values[slot] = read(evaluated.attributes[slot].data, 'vector')
    bpy.data.objects.remove(temp, do_unlink=True)
    bpy.data.meshes.remove(part)
    return p, normal, values, idx, {None: 0, 'Gaze': 1, 'Brow': 2, 'Wind': 3, 'Attention': 4, 'Corners': 5}[motion]


def export(driver):
    bpy.ops.wm.open_mainfile(filepath=str(root / (driver + '.blend')), load_ui=False)
    arrays = {key: [] for key in ('position', 'normal', 'paint', 'lids', 'jaw', 'motion', 'index')}
    count = 0
    for obj in list(bpy.context.scene.objects):
        if obj.type != 'MESH' or obj.parent_bone != 'Head' or obj.hide_render:
            continue
        # Inverted hulls rely on back-face culling. The game's two-sided
        # material would draw them over the skin.
        if obj.name.endswith(' Ink') or obj.name.startswith('Pressure'):
            continue
        part = reduce_part(obj)
        if part is None:
            continue
        pos, normals, values, idx, kind = part
        color = np.clip(values['color'], 0, 1) ** (1 / 2.2)
        paint = np.column_stack((np.rint(255*color), np.full(len(pos), kind)))
        arrays['paint'].append(paint.astype('u1'))
        rest = pos - [0, 0, 1.635]
        assert np.abs(rest).max() < .32767
        arrays['position'].append(np.rint(rest * 100000).astype('<i2'))
        arrays['normal'].append(np.rint(normals * 127).astype('i1'))
        for attr in ('lids', 'jaw', 'motion'):
            delta = values.get(attr, np.zeros_like(pos))
            arrays[attr].append(np.clip(np.rint(delta * 4000), -127, 127).astype('i1'))
        arrays['index'].append((idx + count).astype('<u2'))
        count += len(pos)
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
