"""Bake steering-hand shape keys for the six-head cast.

blender -b --factory-startup --python-exit-code 1 -P tools/hands.py -- CAST [HANDS.blend]
CAST is the folder of rest rigs used for mirror_heads.py. Without CAST the
measurements below reproduce the same compression from the checked-in cage.
The .blend retains the welded controls, finger groups and editable poses.
"""
import gzip
import json
import math
from pathlib import Path
import struct
import subprocess
import sys

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
# Rest hand length, head height in mm, added pad and knuckle relief (mm), skin.
CAST = {
    "tsubame": (96.3, 245, .43, .61, (.58, .265, .143)),
    "shihu":   (96.0, 227, .66, .42, (.59, .269, .139)),
    "kitsune": (95.1, 236, .26, .32, (.63, .320, .185)),
    "mikado":  (100., 259, .35, .65, (.58, .260, .139)),
    "rusa":    (113., 267, .98, 1.04, (.39, .155, .071)),
    "okami":   (100., 240, .56, 1.09, (.43, .175, .083)),
}
FINGERS = ['Pinky', 'Ring', 'Middle', 'Index', 'Thumb']


def measure(path):
    bpy.ops.wm.open_mainfile(filepath=str(path.absolute()), load_ui=False)
    rig = next(obj for obj in bpy.context.scene.objects if obj.type == 'ARMATURE')
    def length(key):
        bone = rig.data.bones[key]
        return round(1000 * ((rig.matrix_world @ bone.tail_local)
                             - (rig.matrix_world @ bone.head_local)).length, 1)
    return length('Hand.R'), length('Head')


def cage():
    js = """
    import {fetchBuf,parsePack} from './js/pack.js';
    import fs from 'node:fs';
    const file=fs.readFileSync('data/cabin.png');
    const {get,h}=parsePack(await fetchBuf('data:image/png;base64,'+file.toString('base64')));
    const hand=h.parts.hand,d={sc:hand.sc};
    for(const key of ['p','p2','p3','n','n2','n3','i']) d[key]=[...get(hand[key])];
    console.log(JSON.stringify(d));
    """
    d = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js], cwd=ROOT))
    sc = d['sc'] * 1000.
    p = np.stack([np.array(d['p'+k]).reshape(-1, 4) for k in ('', '2', '3')])
    n = np.stack([np.array(d['n'+k]).reshape(-1, 4) for k in ('', '2', '3')])
    # Weld old texture seams in the three poses together. Never weld a
    # contacting fingertip to a different surface in just one pose.
    _, take, rev = np.unique(p[:, :, :3].transpose(1, 0, 2).reshape(len(p[0]), -1),
                             axis=0, return_index=True, return_inverse=True)
    tri = rev.reshape(-1)[np.array(d['i']).reshape(-1, 3)]
    return sc, p[:, take, :3]*sc, n[:, take, :3]/127., p[0, take, 3], tri


def ramp(x):
    f = np.clip(x, 0., 1.)
    return f*f*(3.-2.*f)


def dome(x):
    return np.exp(-x*x)


def shape(pos, norm, size, height, pad, ridge):
    # Work in the open hand. The same features follow their own surface
    # normal through the three shapes. Leave the wrist and contact seats fixed.
    x, y, z = pos[2].T
    digit = np.digitize(y, [-42., -17., 11., 39.])
    tips = np.array([-43., -65., -84., -79., -20.5])[digit]
    spans = np.array([11., 14., 16., 15., 16.])[digit]
    sides = np.stack([y+51.-.18*(z+43.), y+34.-.15*(z+65.), y+2.5-.025*(z+84.),
                      y-28.+.064*(z+78.), y-56.+.39*(z+20.)])[digit, np.arange(len(y))]
    side = sides/np.array([4., 4.95, 5.45, 5.25, 6.7])[digit]
    along = z-tips
    dorsal = ramp((norm[2, :, 0]+.04)*1.55)
    nail = dome(side**2)*dome((along/6.)**2)
    joint = dome((along-spans)/5.)+.8*dome((along-2*spans)/6.)
    pad_end = dome((along-2.)/10.)
    crease = dome((along-spans-1.)/2.3) + dome((along-2*spans)/2.8)
    crown = dome((z-np.array([6., 1., -4., -5., 2.])[digit])/8.)*dome(side*.62)
    fingers = ramp((15.-z)/19.)
    # A readable silhouette, fuller distal pads and a softer nail plane.
    # Keep the pad that bears the rim flatter than the back of each joint.
    depth = (.34+.54*pad)*fingers + (.36+pad*.62)*pad_end
    depth += ridge*(1.38*crown+.72*joint*fingers)*dorsal
    depth += (.64*pad_end-.34*crease)*(1.-dorsal)*fingers
    depth -= .45*nail*dorsal
    depth += .37*dome((z-23.)/24.)*(.8+pad)
    depth *= ramp((76.-z)/33.)
    shaped = pos+norm*depth[None, :, None]
    # Group the digits around a relaxed metacarpal fan. Keep the spread
    # UV frame intact where it supplies the IK and nail landmarks.
    for i in (0, 1):
        gain = ramp((8.-z)/46.)*(digit != 4)
        shaped[i, :, 1] -= np.array([-1.5, -1.05, 0., .75, 0.])[digit]*gain
    size_gain = (size/100.-1.)*.39+(height/250.-1.)*.19
    for i in range(3):
        shaped[i, :, 1] += pos[i, :, 1]*size_gain*ramp((65.-z)/45.)*.62
        shaped[i, :, 2] += size_gain*np.minimum(z, 0.)*(.24 if i == 0 else .54)
    return shaped, digit


def sculpt(name, poses, digit, ao, tri, tint):
    mesh = bpy.data.meshes.new(name + ' | Right hand')
    mesh.from_pydata((poses[0]*.001).tolist(), [], tri.tolist())
    mesh.update()
    mesh.polygons.foreach_set('use_smooth', np.ones(len(tri), dtype=bool))
    attr = mesh.attributes.new('Occlusion', 'FLOAT', 'POINT')
    attr.data.foreach_set('value', np.array(ao/255., 'f'))
    hand = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(hand)
    for j, key in enumerate(FINGERS):
        group = hand.vertex_groups.new(name=key)
        group.add(np.flatnonzero((digit == j) & (poses[2, :, 2] < 12.)).tolist(), 1., 'REPLACE')
    for label, pose in zip(('Wheel', 'Lever', 'Relax'), poses):
        key = hand.shape_key_add(name=label, from_mix=False)
        key.data.foreach_set('co', np.array(pose.ravel()*.001, 'f'))
    sub = hand.modifiers.new("Rounded pads", 'SUBSURF')
    sub.levels = sub.render_levels = 1
    cut = hand.modifiers.new("Stable topology", 'TRIANGULATE')
    cut.quad_method = 'FIXED'
    mat = bpy.data.materials.new(name + ' | skin')
    mat.diffuse_color = (*tint, 1.)
    mesh.materials.append(mat)
    coords = []
    indices = None
    for k in range(3):
        keys = hand.data.shape_keys.key_blocks
        keys[1].value, keys[2].value = int(k == 1), int(k == 2)
        ev = hand.evaluated_get(bpy.context.evaluated_depsgraph_get())
        m = ev.data
        data = np.empty(len(m.vertices)*3, 'f')
        m.vertices.foreach_get('co', data)
        coords.append(data.reshape(-1, 3)*1000.)
        ix = np.empty(len(m.loops), np.int32)
        m.loops.foreach_get('vertex_index', ix)
        if indices is None:
            indices = ix
            light = np.empty(len(m.vertices), 'f')
            m.attributes['Occlusion'].data.foreach_get('value', light)
        else:
            assert np.array_equal(ix, indices)
    keys[2].value = 0.
    return hand, np.stack(coords), indices, light


def build(args):
    sizes = {k: v[:2] for k, v in CAST.items()}
    if args:
        for name, dims in sizes.items():
            actual = measure(Path(args[0])/(name+'.blend'))
            print(name, 'wrist to knuckles, head', actual)
            sizes[name] = actual
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc, pos, normal, ao, tri = cage()
    raw = bytearray()
    for slot, (name, (_, _, pad, ridge, tint)) in enumerate(CAST.items()):
        p, digit = shape(pos, normal, *sizes[name], pad, ridge)
        obj, xyz, ix, light = sculpt(name, p, digit, ao, tri, tint)
        obj['rest_mm'], obj['head_mm'] = sizes[name]
        obj.location = ((slot%3-1)*.165, (1-slot//3)*.19, 0.)
        obj.rotation_euler.y = -math.pi/2
        if slot == 0:
            assert len(light) < 65536 and np.abs(xyz/sc).max() < 32767
            print('vertices', len(light), 'triangles', len(ix)//3)
            raw.extend(struct.pack('<4sII', b'HP96', len(light), len(ix)))
            raw.extend(ix.astype('<u2').tobytes())
            raw.extend(np.rint(light*255.).astype('u1').tobytes())
            if len(raw)%2:
                raw.append(0)
            base = np.rint(xyz/sc).astype('<i2')
            raw.extend(base.tobytes())
            topology = ix
        else:
            assert np.array_equal(topology, ix)
            delta = np.rint((xyz-base*sc)/.04)
            assert np.abs(delta).max() < 128
            raw.extend(delta.astype('i1').tobytes())
    (ROOT/'data/driver-hands.bin').write_bytes(gzip.compress(bytes(raw), mtime=0))
    if len(args) > 1:
        bpy.context.scene.unit_settings.system = 'METRIC'
        bpy.context.scene.unit_settings.length_unit = 'MILLIMETERS'
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type == 'VIEW_3D':
                    v = area.spaces.active
                    v.region_3d.view_distance = .62
                    v.region_3d.view_location.y = .095
                    v.region_3d.view_rotation = (1, 0, 0, 0)
                    v.region_3d.view_perspective = 'ORTHO'
                    v.shading.color_type = 'MATERIAL'
                    v.overlay.show_floor = v.overlay.show_axis_x = v.overlay.show_axis_y = False
        bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[1]).absolute()), compress=True)


if __name__ == '__main__':
    build(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
