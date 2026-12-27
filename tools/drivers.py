"""Export the Study 14 six-head cast for the door, cockpit and track cameras.

blender -b -t 4 --python-exit-code 1 -P tools/drivers.py -- CAST [role ...]
Blender coordinates (ahead, left, up) are converted to the car basis once.
Preserves bind points, up to 3 cloth weights, joint hierarchy landmarks,
facial ink, and local expressions. No textures or animation video required.
"""
from pathlib import Path
import gzip
import json
import struct
import sys
import bpy
import numpy as np
from mathutils import Quaternion, Vector

root = Path(__file__).resolve().parents[1]
out = root/'data/drivers'
out.mkdir(parents=True, exist_ok=True)
args = sys.argv[sys.argv.index('--')+1:]
source = Path(args[0]).absolute()
roles = 'tsubame shihu kitsune mikado rusa okami'.split()
bones = ['Hips', 'Waist', 'Spine', 'Neck', 'Head'] + [
    k+'.'+side for side in 'LR'
    for k in ['Thigh', 'Shin', 'Foot', 'UpperArm', 'Forearm', 'Hand']]
motion = {'Gaze': 1, 'Brow': 2, 'Wind': 3, 'Attention': 4, 'Corners': 5}
convert = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], dtype='f')


def read(seq, name, n=3, dtype='f'):
    a = np.empty(n*len(seq), dtype)
    seq.foreach_get(name, a)
    return a.reshape((-1, n))


def reduce(pos, tri, attrs, factor):
    """Blender collapse with shared vertex attributes for every expression."""
    mesh = bpy.data.meshes.new('Reduce')
    mesh.from_pydata(pos.tolist(), [], tri.tolist())
    for key, v in attrs.items():
        attr = mesh.attributes.new(key, 'FLOAT_VECTOR', 'POINT')
        attr.data.foreach_set('vector', np.asarray(v, 'f').ravel())
    obj = bpy.data.objects.new('Stage', mesh)
    bpy.context.scene.collection.objects.link(obj)
    if factor < 1:
        dec = obj.modifiers.new('Mobile LOD', 'DECIMATE')
        dec.ratio = factor
    temp = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    temp.calc_loop_triangles()
    ids = read(temp.loop_triangles, 'vertices', 3, 'i').ravel()
    used, ix = np.unique(ids, return_inverse=True)
    pts = read(temp.vertices, 'co')[used]
    norms = read(temp.vertices, 'normal')[used]
    props = {k: read(temp.attributes[k].data, 'vector')[used] for k in attrs}
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.meshes.remove(mesh)
    return pts, norms, props, ix.ravel()


def cheek_shading(pts, norms, eye):
    """Keep the ink lip visible without casting a bar across the smile.

    The mobile simplifier keeps the smile landmarks, but leaves long thin
    triangles just below them. A continuous cheek normal field across this
    strip gives the same gentle wash on the mirror and the exterior model.
    Preserve the nose tip, silhouette, eye sockets and the underside of the jaw.
    """
    x, y, z = (pts-eye).T
    def ramp(v):
        t = v.clip(0, 1)
        return t*t*(3-2*t)
    cheeks = ramp((x-.016)/.038) * ramp((-y-.012)/.027) * ramp((y+.131)/.040)
    nose = ramp((y+.065)/.044)*ramp((.032-np.abs(z))/.022)
    k = (.93*cheeks*(1-nose))[:, None]
    soft = np.stack((x+.015, .66*(y+.026), 1.40*z), axis=1)
    soft /= np.maximum(np.linalg.norm(soft, axis=1, keepdims=True), 1.e-8)
    merged = norms*(1.-k) + soft*k
    return merged/np.maximum(np.linalg.norm(merged, axis=1, keepdims=True), 1.e-8)


def nape_shading(pts, norms, eye, chin, front):
    """Use a single curved light field up to the occipital hairline.

    The articulated neck and the face use different reduction levels and
    bend separately. Blend just the back, leaving the inked jaw untouched.
    """
    x, _, z = (pts-eye).T
    h = pts[:, 1]-chin
    def ramp(u):
        t = u.clip(0, 1)
        return t*t*(3.-2.*t)
    # Continue under the ear up to the throat, below the mandibular
    # contour. Blending above that would wash out the cheeks and nose.
    jaw = ramp((x+.015)/.048)
    weight = ramp((front+.020-x)/.022)*ramp((h+.037)/.038)*ramp((.095-.059*jaw-h)/.026)
    normal = np.stack((x-.003, -.013-.27*h-.31*np.maximum(x, 0.), 1.09*z), axis=1)
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1.e-8)
    merged = norms+(normal-norms)*weight[:, None]
    return merged/np.maximum(np.linalg.norm(merged, axis=1, keepdims=True), 1.e-8)


def obj_group(obj):
    """The racing sleeve replaces both the shoulder and its attached cuff."""
    parent = obj.parent_bone if obj.parent and obj.parent_type == 'BONE' else ''
    if parent == 'Head' and not obj.name.startswith('Neck'):
        return 'face'
    active = [v.name for v in obj.vertex_groups] + [parent]
    if any(s.startswith(('Hand', 'Forearm', 'UpperArm', 'Thumb', 'Index',
                         'Middle', 'Pinky', 'Ring')) for s in active):
        return 'arms'
    if any(s.startswith(('Thigh', 'Shin', 'Foot')) for s in active):
        return 'legs'
    if obj.name.startswith(('Dispatch •', 'Apron • canvas skirt', 'Apron • pocket',
                            'Apron • piping', 'Apron • rivets')):
        return 'carry'
    return 'chest'


def courier_tape(pos, attrs):
    """Fit a narrow ribbon to the original painted rings before reduction.

    A barycentric colour blend across a decimated sleeve smears gold into
    blue. Preserve the signed width and keep the collar and armpit clear,
    so the shader can resolve the woven edge down to a single pixel.
    """
    color = attrs['color']
    gold = color[:, 0] > .53
    uv = np.zeros_like(pos)
    for side in (-1., 1.):
        patch = np.flatnonzero(pos[:, 2]*side > 0)
        ids = patch[gold[patch]]
        rows = np.split(ids, np.flatnonzero(np.diff(ids)>10)+1)
        line = np.array([pos[row].mean(0) for row in rows if len(row)>=4])
        across = pos[patch, 1:]
        gap = np.sum((across[:,None,:]-line[None,:,1:])**2, axis=2)
        near = np.argmin(gap, axis=1)
        delta = pos[patch, 0]-line[near, 0]
        uv[patch, 0] = np.clip(delta/.0084, -7., 7.)
        uv[patch, 1] = np.clip(np.sqrt(gap[np.arange(len(near)), near])/.025, 0., 6.)
    color[gold] = (np.array([73., 106., 165.])/255.)**2.2
    attrs['weave'] = uv


def seat_cloth(pos, attrs, ids, joints, role):
    """Keep the continuous garment from collar to cuff over the seated rig.

    The walk cycle uses individual skeletons. In the car, bind the very same
    fabric to the established 320/280 mm bones and sleeve sections. The inside
    of the cuff covers the wrist insert, also when the insert belongs to a prop.
    """
    if role in ('shihu', 'mikado'):
        return pos, attrs
    cuff, girth = {'tsubame': (.052, 1.), 'kitsune': (.052, .966),
                   'rusa': (.136, 1.025), 'okami': (.074, 1.)}[role]
    w = np.column_stack([attrs['skin'+str(i)] for i in range(0, len(ids), 3)])
    fabric = pos.copy()
    attrs = attrs.copy()
    if role == 'okami':
        attrs['weave'] = attrs['weave'].copy()

    def ease(t):
        x = np.clip(t, 0, 1)
        return x*x*(3-2*x)

    for control in (8, 14):
        start, elbow = np.array(joints[bones[control]])
        wrist = np.array(joints[bones[control+1]][1])
        a, b = elbow-start, wrist-elbow
        upper, fore = np.linalg.norm(a), np.linalg.norm(b)
        a /= upper
        b /= fore
        # Project each ring onto the two arcs of the relaxed sleeve.
        m = w[:, ids.index(control)]+w[:, ids.index(control+1)]
        da, db = (pos-start)@a, (pos-elbow)@b
        bend = ease(((da-upper+db)*.5+.04)/.08)
        ratio = db/(.965*fore)
        reach = (1-bend)*(.32*da/upper)+bend*(.32+(.28-cuff)*ratio)
        radial = (pos-start-da[:, None]*a)*(1-bend[:, None]) + (
                    pos-elbow-db[:, None]*b)*bend[:, None]
        radius = np.linalg.norm(radial, axis=1)
        d = .60-reach
        width = girth*np.interp(d, [.04,.08,.12,.16,.20,.28,.40,.48,.56],
                                [.031,.038,.043,.048,.049,.051,.053,.055,.058])
        # Preserve the tucked-in binding and the illustrated folds.
        rolled = np.clip(.5+.5*radius/.052, .89, 1.08)
        rolled *= 1-.55*ease((.033-radius)/.021)
        radial *= (width*rolled/np.maximum(radius, .0001))[:, None]
        along = start+np.minimum(.32, reach)[:, None]*a+np.maximum(0, reach-.32)[:, None]*b
        blend = (ease((da-.037)/.109)*ease(m))[:, None]
        fabric += blend*(along+radial-pos)
        if role == 'okami':
            # Measure the checks along the garment, not the world axes.
            # The front and back of an elbow share a full stripe.
            side = 1. if control == 8 else -1.
            across = side*(3.55-radial[:,0]/.044+.03*np.sin(48*reach))
            length = start[1]/.055+.25-reach/.046+.017*np.sin(97*radial[:,0])
            uv = attrs['weave'][:,:2]
            uv += blend*(np.column_stack((across, length))-uv)
    return fabric, attrs


def decode_weights(obj, mesh):
    """Keep the full weight field including branch vertices until after collapse."""
    if obj.parent and obj.parent_type == 'BONE':
        b = obj.parent_bone
        idx = bones.index(b if b in bones else 'Hand.'+b[-1])
        return [idx], {}
    if not len(obj.vertex_groups):
        return [2], {}

    def index(group):
        key = group.name
        if key.startswith(('Index.', 'Ring.', 'Pinky.', 'Thumb.', 'Middle.')):
            key = 'Hand.' + key[-1]
        return bones.index(key)
    channels = [index(v) for v in obj.vertex_groups]
    ids = sorted(set(channels))
    if len(ids) == 1:
        return ids, {}
    columns = [ids.index(k) for k in channels]
    w = np.zeros((len(mesh.vertices), (len(ids)+2)//3*3), 'f')
    for j, vertex in enumerate(mesh.vertices):
        for group in vertex.groups:
            w[j, columns[group.group]] += group.weight
    assert w.sum(1).min() > .8, obj.name
    return ids, {'skin'+str(i):w[:, i:i+3] for i in range(0,w.shape[1],3)}


def skin_bytes(props, ids, count):
    if len(ids) == 1:
        b = np.tile(np.array([ids[0], 0, 0], 'u1'), (count, 1))
        w = np.tile(np.array([255, 0, 0], 'u1'), (count, 1))
        return b, w
    w = np.column_stack([props['skin'+str(i)] for i in range(0,len(ids),3)])
    w = np.maximum(0.,w)
    k = np.argsort(-w,axis=1)[:, :3]
    w = np.take_along_axis(w,k,1)
    b = np.array(ids+[0,0],dtype='u1')[k]
    assert min(w.sum(1)) > .67
    w = np.rint(255*w/w.sum(1)[:,None]).astype('i4')
    w[:,0] += 255-w.sum(1)
    return b,w.astype('u1')


def grips(rig, scene):
    """Sample the continuous Blender skin twice to retain an arc through the grasp."""
    digits = ['Pinky','Ring','Middle','Index','Thumb']
    saved = rig.animation_data.action
    targets = [o for o in scene.objects if o.name.startswith(('Palm to fingertips', 'Finger •'))]
    rot = {}
    for side,sign in [('L',1),('R',-1)]:
        for j, finger in enumerate(digits):
            for seg in range(3):
                bone = rig.pose.bones[finger+'.'+str(seg+1)+'.'+side]
                # Curl toward the palm across the knuckles. The thumb opposes
                # the four fingertips instead of curling through the index.
                axis = (1,0,.26)
                amount = (.46,.74,.45)[seg]*(1.-j*.043)
                if finger=='Thumb':
                    axis = (.21,-sign*.57,1.)
                    amount = (.18,.36,.26)[seg]
                direction = bone.bone.matrix_local.to_3x3().inverted() @ Vector(axis).normalized()
                assert bone.rotation_mode == 'QUATERNION'
                rot[bone] = (bone.rotation_quaternion.copy(),direction,-amount*sign)
    rig.animation_data.action = None
    def sample(f):
        for bone,(q,axis,angle) in rot.items():
            bone.rotation_quaternion = Quaternion(axis,f*angle) @ q
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        return {o.name:read(o.evaluated_get(dg).data.vertices,'co') for o in targets}
    try:
        half = sample(.5)
        close = sample(1.)
    finally:
        for bone,(q,_,_) in rot.items():
            bone.rotation_quaternion = q
        rig.animation_data.action = saved
        scene.frame_set(1)
        bpy.context.view_layer.update()
    return half, close



def lap(rig, scene):
    """Preserve the draped pocket and hem relative to the seated pelvis."""
    scene.frame_set(159)
    deps = bpy.context.evaluated_depsgraph_get()
    hip = convert @ np.asarray(rig.matrix_world @ rig.pose.bones['Hips'].head)
    parts = {}
    for obj in scene.objects:
        if obj.type == 'MESH' and obj_group(obj) == 'carry' and obj.data.shape_keys:
            ev = obj.evaluated_get(deps)
            matrix = np.asarray(ev.matrix_world, 'f')
            points = read(ev.data.vertices, 'co') @ matrix[:3, :3].T + matrix[:3, 3]
            parts[obj.name] = points @ convert.T - hip
    scene.frame_set(1)
    return parts


def export(role):
    bpy.ops.wm.open_mainfile(filepath=str(source / (role+'.blend')), load_ui=False)
    scene = bpy.context.scene
    scene.frame_set(1)
    rig = next(o for o in scene.objects if o.type == 'ARMATURE')
    scalp = next(o for o in scene.objects if o.name.startswith('Head • continuous'))
    eye = convert @ np.array(scalp.matrix_world.translation)
    def world(q):
        return (convert @ np.array(rig.matrix_world @ q)).round(6).tolist()
    joints = {b: [world(rig.pose.bones[b].head), world(rig.pose.bones[b].tail)] for b in bones}
    layout = {'driver': role, 'height': scene['Stature mm']/1000.,
              'joints': joints, 'centre': eye.round(6).tolist()}
    neck = bpy.data.objects['Neck']
    forward = max((neck.matrix_world @ v.co).x for v in neck.data.vertices)-eye[0]
    chunks = bytearray()
    def add(table, key, values):
        a = np.concatenate(values)
        chunks.extend(bytes(-len(chunks) % a.dtype.itemsize))
        table[key] = [a.dtype.str[1:], len(chunks), a.size]
        chunks.extend(a.tobytes())
    seated = lap(rig, scene) if role == 'shihu' else {}
    half, close = grips(rig, scene)
    dg = bpy.context.evaluated_depsgraph_get()
    parts = []
    for obj in list(scene.objects):
        if (obj.type != 'MESH' or obj.hide_render or obj.name.endswith(' Ink')
                or obj.name.startswith(('Pressure', 'Ink •', 'Studio', 'Shadow'))):
            continue
        if 'Pigment' not in obj.data.color_attributes:
            continue
        group = obj_group(obj)
        ev = obj.evaluated_get(dg)
        mesh = ev.data
        if group == 'face' and len(mesh.vertices) != len(obj.data.vertices):
            mesh = obj.data
        if not len(mesh.polygons):
            continue
        mesh.calc_loop_triangles()
        matrix = np.asarray(ev.matrix_world, dtype='f')
        xform = convert @ matrix[:3, :3]
        key = obj.data.shape_keys
        keys = key.key_blocks if key else {}
        local = read(keys[0].data if group == 'face' and keys else mesh.vertices, 'co')
        pos = local @ xform.T + convert @ matrix[:3, 3]
        tri = read(mesh.loop_triangles, 'vertices', 3, 'i')
        if np.linalg.det(xform) < 0:
            tri = tri[:, ::-1]
        attrs = {'color':read(mesh.color_attributes['Pigment'].data, 'color', 4)[:, :3]}
        if role == 'okami' and obj.name.startswith('Head • continuous'):
            # The lowest combed tufts part at the back when seen from
            # below. Put a salt-and-pepper undercoat on the exposed scalp,
            # stopping at the neck, behind the ears and hairline.
            px, py, pz = (pos-eye).T
            rear = np.clip((-px-.051)*55, 0, 1)
            edge = .066 + .003*np.sin(274*pz) - .014*np.abs(pz)/.087
            blend = (rear*np.clip((py+edge)*112, 0, 1))[:, None]
            attrs['color'] = (attrs['color']*(1-blend)+np.array([.057,.049,.05])*blend)
        kind = 0
        ids = None
        if group == 'face':
            change = next((k for k in motion if k in keys), None)
            kind = motion.get(change, 0)
            for target, name in [('lids', 'Blink'), ('jaw', 'Jaw'), ('motion', change)]:
                if name and name in keys:
                    delta = read(keys[name].data, 'co') - local
                    if name == 'Jaw' and 'Mandible • open' in keys:
                        delta += read(keys['Mandible • open'].data, 'co')-local
                    attrs[target] = delta @ xform.T
        else:
            ids, ws = decode_weights(obj, mesh)
            attrs.update(ws)
            if role == 'okami' and 'Weave' in mesh.attributes:
                attrs['weave'] = read(mesh.attributes['Weave'].data, 'vector')
                kind = 1
            if obj.name in seated:
                # Pin the waistband to the shirt. The lower skirt follows
                # the hips, not the torso when she bends to reach the door.
                assert len(pos) == len(seated[obj.name])
                hip = np.array(joints['Hips'][0])
                k = np.clip((pos[:, 1:2]-hip[1]-.052)/.134, 0, 1)
                k = k*k*(3-2*k)
                upper = (read(keys['Drape • knees'].data, 'co')-local) @ xform.T
                lower = seated[obj.name]+hip-pos
                attrs.update(grip=(1-k)*lower+k*upper,
                             skin0=np.column_stack([1-k, k, np.zeros_like(k)]))
                ids, kind = [0, 2], 2
            if obj.name in close:
                grip = close[obj.name]
                attrs['grip'] = (grip-local) @ xform.T
                attrs['arc'] = (half[obj.name]-(grip+local)*.5) @ xform.T
        n = len(pos)
        ratio = 1 if n < 260 else .32 if n < 1200 else .16
        if group == 'face':
            ratio = 1 if n < 850 or obj.name.startswith('Glasses') else .33 if n < 2500 else .16
            if obj.name.startswith('Head • continuous'):
                ratio = .22
        if obj.name.startswith(('Brush', 'Stroke')):
            ratio = max(.31, ratio)
        if obj.name.startswith('Palm to fingertips'):
            ratio = .19 if n < 24000 else .113
        if obj.name.startswith(('Finger •', 'Throat •')):
            ratio = .46
        if obj.name.startswith('Jacket • continuous'):
            ratio = .17 if n < 40000 else .122
        if obj.name.startswith('Collar •'):
            ratio = .054
        if obj.name.startswith('Hood •'):
            ratio = .225
        if group in ('legs', 'carry'):
            ratio = min(ratio, .14)
        if kind == 2:
            ratio = .42 if n < 1000 else .24
        if obj.name.startswith('Shoe'):
            ratio = .12
        if obj.name.startswith(('Wristwatch •', 'Newsbag slide')):
            # Small articulated watch hands and metal links disappear
            # under a triangle budget based on the whole forearm.
            ratio = 1
        if obj.name.startswith(('Dispatch • folded newspaper', 'Coat •', 'Apron • crossed straps', 'Apron • apron tie')):
            ratio = .42
        # Only the outer shells get an ink contour. Excluding eye patches
        # and the open hair strokes avoids a halo over the face.
        shell = obj.name.startswith(('Head • continuous', 'Ear • ', 'Palm to fingertips',
            'Jacket • continuous', 'Trousers • continuous', 'Hood • folded', 'Headphones • cup'))
        if shell:
            p, q, r = (pos-pos.mean(0))[tri].transpose(1,0,2)
            if np.sum(p*np.cross(q,r)) < 0:
                tri = tri[:, ::-1]
        if obj.name.startswith('Jacket • continuous'):
            if role == 'tsubame':
                courier_tape(pos, attrs)
                kind = 1
            p, props = seat_cloth(pos, attrs, ids, joints, role)
            # Keep extra sleeve rings around the narrow courier braid.
            keep = .17 if role == 'tsubame' else .095
            parts.append(('lining', p, tri, props, keep, ids, kind, obj.name, False))
        parts.append((group, pos, tri, attrs, ratio, ids, kind, obj.name, shell))
    grouped = {name:[] for name in ['lining', 'chest', 'carry', 'legs', 'arms', 'face']}
    for group, pos, tri, attrs, ratio, ids, kind, name, shell in parts:
        pts, norms, props, ix = reduce(pos, tri, attrs, ratio)
        if not len(pts):
            continue
        if name.startswith('Head • continuous'):
            norms = cheek_shading(pts, norms, eye)
        if name == 'Neck' or name.startswith('Head • continuous'):
            norms = nape_shading(pts, norms, eye, layout['height']*(5/6), forward)
            if name == 'Neck':
                kind = 3
        paint = np.clip(props['color'], 0, 1)**(1/2.2)
        attr = {'normal':np.rint(norms*127).astype('i1'),
                'paint':np.column_stack([np.rint(255*paint), np.full(len(pts), kind)]).astype('u1')}
        if group == 'face':
            v = (pts-eye)*100000
            for k in ['lids', 'jaw', 'motion']:
                dy = props.get(k, np.zeros_like(pts))
                attr[k] = np.rint(dy*4000).clip(-127,127).astype('i1')
            if name.startswith('Lip line'):
                layout['mouth'] = (pts.mean(0)-eye).round(6).tolist()
        else:
            v = pts*16000
            if role in ('okami','tsubame'):
                weave = props.get('weave', np.zeros_like(pts))[:, :2]
                assert np.max(np.abs(weave)) < 64
                attr['weave'] = np.rint(weave*512.).astype('<i2')
            attr['bones'],attr['weights'] = skin_bytes(props,ids,len(pts))
            if kind == 2:
                # The apron uses the two spare hand attributes as a signed
                # high/low pair. Keep the piping precise to 1/16 mm.
                amount = np.rint(props['grip']*16000).astype('i4')
                hi = (amount+128)//256
                assert np.abs(hi).max() < 128
                attr['grip'] = hi.astype('i1')
                attr['arc'] = (amount-hi*256).astype('i1')
            else:
                # An intermediate sample prevents finger shortening.
                for key,scale in [('grip',1000),('arc',3000)]:
                    amount = np.rint(props.get(key,np.zeros_like(pts))*scale)
                    assert np.abs(amount).max() <= 127, (key,name,abs(amount).max())
                    attr[key] = amount.astype('i1')
            if 'grip' in props:
                a,b,c = (pts+props['grip'])[ix.reshape(-1,3)].transpose(1,0,2)
                normals = np.zeros_like(pts)
                np.add.at(normals,ix,np.repeat(np.cross(b-a,c-a),3,axis=0))
                normals /= np.maximum(np.linalg.norm(normals,axis=1,keepdims=True),1.e-14)
                attr['gripN'] = np.rint((normals-norms)*63).astype('i1')
            else:
                attr['gripN'] = np.zeros_like(norms,dtype='i1')
        if np.abs(v).max()>32767:
            raise RuntimeError((name, group, v.min(0), v.max(0)))
        attr['position'] = np.rint(v).astype('<i2')
        grouped[group].append((attr, ix, shell))
    for section, order in [('face',['face']), ('body',['lining','chest','carry','legs','arms'])]:
        table = layout[section] = {'contours':[]}
        attributes = {'index':[]}
        count, begin = 0, 0
        for key in order:
            for attr, ix, shell in grouped[key]:
                if shell:
                    table['contours'].append([begin,len(ix)])
                attributes['index'].append((ix+count).astype('<u2'))
                for k, v in attr.items():
                    attributes.setdefault(k, []).append(v)
                count += len(attr['position'])
                begin += len(ix)
            table[key+'End'] = begin
        assert count < 65536, (role, section, count)
        for k, ls in attributes.items():
            add(table, k, ls)
        print(role, section, count, 'vertices', begin//3, 'triangles', flush=True)
    header = json.dumps(layout, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    block = struct.pack('<4sI', b'CAST', len(header)) + header + chunks
    (out/(role+'.bin')).write_bytes(gzip.compress(block, mtime=0))


for actor in args[1:] or roles:
    export(actor)
