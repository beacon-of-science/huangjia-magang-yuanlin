"""Build local, editable campus studies from the original skinned Remy and Megan FBXs.

Run in Blender background mode with -- --name Remy (or Megan). No runtime export.
"""

import argparse
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from source_register import HOME, read_register, fingerprint
from student import ROOT, HERO, blend_path, action, report, target
from inspect_student import studio, render

MODELS = HOME / 'converted/models'
OUTPUT = ROOT / 'local/test-output/phase2/remy'
CHARACTERS = {'Remy': ('M', 0.999, 67), 'Megan': ('F', 0.938, 65)}
ROLES = {
    'Remy': ('Body', 'Tops', 'Bottoms', 'Shoes', 'Hair', 'Eyelashes'),
    'Megan': ('Ch22_Body', 'Ch22_Shirt', 'Ch22_Pants', 'Ch22_Sneakers', 'Ch22_Hair', 'Ch22_Eyelashes'),
}
CLIPS = ('Idle', 'Walk', 'Run')
PACK = '03 | Campus backpack'
I = Matrix.Identity(4)


def group(name):
    coll = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(coll)
    return coll


def points(o, evaluated=False):
    if evaluated:
        o = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    p = np.empty(len(o.data.vertices) * 3, dtype=np.float32)
    o.data.vertices.foreach_get('co', p)
    mat = np.array(o.matrix_world)
    return p.reshape(-1, 3) @ mat[:3, :3].T + mat[:3, 3]


def fingerprint_skin(o):
    # Hash native weights independently of geometry, so rest-shape edits cannot mask reweighting.
    skin = [[(o.vertex_groups[g.group].name, g.weight) for g in v.groups] for v in o.data.vertices]
    mesh = o.data
    return dict(
        vertices=len(skin),
        triangles=sum(len(p.vertices) - 2 for p in mesh.polygons),
        weights=hashlib.sha256(json.dumps(skin).encode()).hexdigest(),
        overFour=sum(sum(w > 1e-7 for _, w in row) > 4 for row in skin),
        unweighted=sum(not any(w > 0 for _, w in row) for row in skin),
        topology=hashlib.sha256(
            np.asarray([v.vertex_index for v in mesh.loops], dtype='<i4').tobytes()
        ).hexdigest(),
        uv=hashlib.sha256(
            np.asarray([v.uv[:] for v in mesh.uv_layers.active.data], dtype='<f4').tobytes()
        ).hexdigest(),
    )


def compact(rig):
    return {b.name.split(':')[-1]: b.name for b in rig.data.bones}


def joints(rig):
    return {
        k: np.array(rig.matrix_world @ rig.data.bones[name].head_local) for k, name in compact(rig).items()
    }


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def anatomy(j):
    dist = lambda a, b: float(np.linalg.norm(j[a] - j[b]))
    result = {'shoulderSpan': dist('LeftArm', 'RightArm'), 'hipSpan': dist('LeftUpLeg', 'RightUpLeg')}
    for s in ('Left', 'Right'):
        for part, a, b in [
            ('upperArm', 'Arm', 'ForeArm'),
            ('forearm', 'ForeArm', 'Hand'),
            ('thigh', 'UpLeg', 'Leg'),
            ('shin', 'Leg', 'Foot'),
            ('palmToMiddle', 'Hand', 'HandMiddle1'),
        ]:
            result[s + part] = dist(s + a, s + b)
    return result


def fit_rest(rig, objects, name, info):
    # Canonical Blender space: Z up, Y forward, anatomical left at negative X.
    original = joints(rig)
    visible = np.vstack([points(o) for o in objects])
    floor, top = visible[:, 2].min(), visible[:, 2].max()
    height = 1.774 if name == 'Remy' else 1.770
    scale = height / (top - floor)
    origin = (original['LeftUpLeg'] + original['RightUpLeg']) / 2
    axes = Matrix.Rotation(math.pi, 4, 'Z')
    transform = (
        Matrix.Diagonal((scale, scale, scale, 1)) @ axes @ Matrix.Translation((-origin[0], -origin[1], -floor))
    )
    j = {k: np.array(transform @ Vector(v)) for k, v in original.items()}
    mid = lambda key: (j['Left' + key] + j['Right' + key]) / 2
    levels = [0, mid('Foot')[2], mid('Leg')[2], mid('UpLeg')[2], mid('Arm')[2], height]
    dest = [0, 0.108, 0.493, 0.909, 1.403, height]
    centers = [mid(k) for k in ('Foot', 'Foot', 'Leg', 'UpLeg', 'Arm')] + [j['Head']]

    def reshape(p):
        x, y, z = p.T
        u = x - np.interp(z, levels, [c[0] for c in centers])
        v = y - np.interp(z, levels, [c[1] for c in centers])
        w = np.interp(z, levels, dest)
        # Widen the head slightly without changing the face UV map or flattening the hair cards.
        head = smooth(z, levels[-2] + 0.055, height - 0.16)
        excess = (0.082 if name == 'Remy' else 0.095) * head
        u *= 1 + excess
        v *= 1 + excess
        for side, sign in [('Left', -1), ('Right', 1)]:
            shoulder, elbow, wrist = (j[side + k] for k in ('Arm', 'ForeArm', 'Hand'))
            arm = sign * x
            mix = smooth(arm, 0.045, 0.156) * smooth(z, 1.13, 1.31) * (1 - head)
            arm_x = [0, sign * shoulder[0], sign * elbow[0], sign * wrist[0]]
            arm_y = [shoulder[1], shoulder[1], elbow[1], wrist[1]]
            arm_z = [shoulder[2], shoulder[2], elbow[2], wrist[2]]
            span = arm_x[-1]
            hand_scale = 0.80 if name == 'Remy' else 0.96
            reach = (
                np.interp(arm, arm_x, [0, 0.18746, 0.49446, 0.77046]) + np.maximum(0, arm - span) * hand_scale
            )
            diameter = 1 + (hand_scale - 1) * smooth(arm, span - 0.1, span + 0.015)
            u += mix * (sign * reach - u)
            v += mix * ((y - np.interp(arm, arm_x, arm_y)) * diameter - v)
            w += mix * (1.403 + (z - np.interp(arm, arm_x, arm_z)) * diameter - w)
            leg = smooth(arm, 0, 0.052) * (1 - smooth(z, levels[3], levels[3] + 0.24))
            leg_x = [j[side + k][0] for k in ('Foot', 'Foot', 'Leg', 'UpLeg')]
            u += leg * (
                sign * 0.099
                - np.interp(z, levels[:4], leg_x)
                + np.interp(z, levels[:4], [c[0] for c in centers[:4]])
            )
        if name == 'Remy':
            u *= 1 - 0.155 * smooth(z, 0.945, 1.05) * (1 - smooth(z, 1.125, 1.245))
        return np.stack([u, v, w], axis=1)

    # Preserve vertex order, materials, UV seams, hierarchy and all original skin weights.
    for o in objects:
        o.data.transform(transform @ o.matrix_world)
        o.matrix_parent_inverse = I
        o.matrix_basis = I
        coords = np.array([v.co[:] for v in o.data.vertices])
        result = reshape(coords)
        if name == 'Remy' and o.name == 'Body':
            # Remy's source left little finger intersects the ring finger near the web.
            # Move its bind surface and corresponding joint chain by the same 1 mm.
            pinky = {g.index for g in o.vertex_groups if g.name.split(':')[-1].startswith('LeftHandPinky')}
            result[:, 1] -= 0.001 * np.array(
                [sum(g.weight for g in v.groups if g.group in pinky) for v in o.data.vertices]
            )
            info['leftPinkyOffsetM'] = -0.001
        o.data.vertices.foreach_set('co', np.ascontiguousarray(result, dtype=np.float32).ravel())
        o.data.update()
    rig.data.transform(transform @ rig.matrix_world)
    rig.matrix_world = I
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bones = list(rig.data.edit_bones)
    changed = reshape(np.array([p[:] for b in bones for p in (b.head, b.tail)]))
    # Extrapolate auxiliary end bones outside the mesh envelope.
    for b in bones:
        b.use_connect = False
    for i, b in enumerate(bones):
        h, t = changed[i * 2 : i * 2 + 2]
        if name == 'Remy' and b.name.split(':')[-1].startswith('LeftHandPinky'):
            h[1] -= 0.001
            t[1] -= 0.001
        if np.linalg.norm(t - h) < 1e-5:
            t = h + np.array(b.tail - b.head)
        b.head = h
        b.tail = t
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.update()
    post = joints(rig)
    assert post['LeftHand'][0] < 0 and post['LeftToeBase'][1] > post['LeftFoot'][1]
    info.update(
        inputHeightM=float(top - floor),
        yawDegrees=180,
        uniformScale=float(scale),
        sourceLengthsM=anatomy(original),
        fittedLengthsM=anatomy(post),
        sourceLevels=list(map(float, levels)),
        studentLevels=dest,
    )
    return post


def style(meshes, name):
    body, shirt, pants, shoes, hair, lashes = [meshes[n] for n in ROLES[name]]

    def principled(mat):
        return next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')

    # Keep the original textures editable, including the separate RGB opacity maps on Remy.
    for mat in bpy.data.materials:
        if not mat.node_tree:
            continue
        bsdf = principled(mat)
        alpha = bsdf.inputs['Alpha']
        if alpha.is_linked and name == 'Remy':
            tex = alpha.links[0].from_node
            if tex.type == 'TEX_IMAGE' and 'Opacity' in tex.image.name:
                tex.image.colorspace_settings.name = 'Non-Color'
                mat.node_tree.links.new(tex.outputs['Color'], alpha)
        rough = bsdf.inputs['Roughness']
        if rough.is_linked:
            tex = rough.links[0].from_socket
            inv = mat.node_tree.nodes.new('ShaderNodeInvert')
            inv.label = 'Gloss to roughness'
            inv.location = (-320, -310)
            mat.node_tree.links.new(tex, inv.inputs['Color'])
            mat.node_tree.links.new(inv.outputs[0], rough)
        spec = bsdf.inputs['Specular IOR Level']
        if spec.is_linked:
            soften = mat.node_tree.nodes.new('ShaderNodeMath')
            soften.operation = 'MULTIPLY'
            soften.label = 'Soft specular'
            soften.location = (-305, -485)
            soften.inputs[1].default_value = 0.32
            mat.node_tree.links.new(spec.links[0].from_socket, soften.inputs[0])
            mat.node_tree.links.new(soften.outputs[0], spec)
        spec.default_value = 0.18
    palettes = {
        'Remy': [
            (shirt, 'Campus white', (0.017, 0.076, 0.068), (0.91, 0.89, 0.80), 0.26),
            (pants, 'Indigo twill', (0.009, 0.015, 0.024), (0.080, 0.116, 0.17), 0.50),
            (hair, 'Chestnut', (0.012, 0.006, 0.006), (0.133, 0.065, 0.038), 0.69),
        ],
        'Megan': [
            (shirt, 'Sage', (0.055, 0.094, 0.064), (0.55, 0.61, 0.45), 0.64),
            (pants, 'Ink denim', (0.012, 0.017, 0.026), (0.119, 0.149, 0.19), 0.58),
            (hair, 'Espresso', (0.012, 0.006, 0.005), (0.112, 0.055, 0.032), 0.45),
        ],
    }
    for o, label, dark, light, high in palettes[name]:
        mat = o.active_material.copy()
        mat.name = name + ' | ' + label
        o.active_material = mat
        tree = mat.node_tree
        bsdf = principled(mat)
        base = bsdf.inputs['Base Color']
        source = base.links[0].from_socket
        ramp = tree.nodes.new('ShaderNodeValToRGB')
        ramp.name = 'Campus dye'
        ramp.label = label + ' | keep fabric detail'
        ramp.location = (-510, 460)
        a, b = ramp.color_ramp.elements
        a.position = 0.02
        a.color = (*dark, 1)
        b.position = high
        b.color = (*light, 1)
        if name == 'Remy' and o == shirt:
            ramp.color_ramp.elements.new(0.075).color = (0.52, 0.57, 0.53, 1)
        if o == hair:
            rough = bsdf.inputs['Roughness']
            if rough.is_linked:
                tree.links.remove(rough.links[0])
            rough.default_value = 0.59
            # The original hair card normals are very strong under the studio rim light.
            for node in tree.nodes:
                if node.type == 'NORMAL_MAP':
                    node.inputs['Strength'].default_value = 0.38
        tree.links.new(source, ramp.inputs[0])
        tree.links.new(ramp.outputs[0], base)
        mat.diffuse_color = (*light, 1)
    return dict(shirt=shirt.name, pants=pants.name, body=body.name, shoes=shoes.name, hair=hair.name)


def student_driver(native, sex, body_scale, info):
    controls = group('02 | Student motion')
    pack = group(PACK)
    helpers = group('04 | Bind offsets')
    accessories = ['Satchel' + sex, 'Zip' + sex, 'Bottle' + sex]
    with bpy.data.libraries.load(str(blend_path(sex)), link=False) as (_, dest):
        dest.objects = ['ShundeStudent', *accessories]
        dest.actions = list(CLIPS)
    driver = dest.objects[0]
    controls.objects.link(driver)
    driver.hide_render = True
    driver.data.display_type = 'STICK'
    driver.show_in_front = True
    driver.hide_set(True)
    for o in dest.objects[1:]:
        pack.objects.link(o)
        o.hide_render = False
        o.hide_viewport = False
        o.hide_set(False)
    for act in dest.actions:
        act.use_fake_user = True
    bpy.context.view_layer.update()
    _, joint_ids, err = target(driver)
    info.update(studentBindError=err, studentJointCount=len(joint_ids))
    anchor = bpy.data.objects.new('Campus scale', None)
    controls.objects.link(anchor)
    anchor.empty_display_size = 0.08
    native.parent = anchor
    driver.parent = anchor
    anchor.scale = (body_scale,) * 3
    tags = compact(native)
    maps = {
        'Hips': 'Pelvis',
        'Spine': 'Spine',
        'Spine1': 'Spine',
        'Spine2': 'Chest',
        'Neck': 'Neck',
        'Head': 'Skull',
    }
    for side in ('Left', 'Right'):
        for src, dst in [
            ('Shoulder', 'Clavicle'),
            ('Arm', 'Arm'),
            ('ForeArm', 'Forearm'),
            ('Hand', 'Palm'),
            ('UpLeg', 'Thigh'),
            ('Leg', 'Shin'),
            ('Foot', 'Ankle'),
            ('ToeBase', 'Toe'),
        ]:
            maps[side + src] = side[0] + dst
    bind = native.data.bones
    for src, dst in maps.items():
        b = bind[tags[src]]
        d = driver.data.bones[dst]
        # Bone parenting in Blender starts at the bone tail. Cancel the tail offset and
        # move source T-pose arms down into the student's neutral local frame.
        rotation = I.copy()
        pos = b.head_local - Vector((0, 0, 0.006))
        if dst[1:] in ('Arm', 'Forearm', 'Palm'):
            side = 'Left' if src.startswith('Left') else 'Right'
            a, c = ('Arm', 'ForeArm') if dst.endswith('Arm') else ('ForeArm', 'Hand')
            direction = bind[tags[side + c]].head_local - bind[tags[side + a]].head_local
            rotation = direction.rotation_difference(Vector((0, 0, -1))).to_matrix().to_4x4()
            pos = d.head_local
        elif dst[1:] in ('Thigh', 'Shin', 'Ankle'):
            pos = d.head_local
            if dst[1:] in ('Thigh', 'Shin'):
                following = (
                    src.replace('UpLeg', 'Leg') if dst.endswith('Thigh') else src.replace('Leg', 'Foot')
                )
                direction = bind[tags[following]].head_local - b.head_local
                rotation = direction.rotation_difference(Vector((0, 0, -1))).to_matrix().to_4x4()
        rest = Matrix.Translation(pos) @ rotation @ b.matrix_local.to_3x3().to_4x4()
        empty = bpy.data.objects.new('Offset | ' + src, None)
        helpers.objects.link(empty)
        empty.parent = driver
        empty.parent_type = 'BONE'
        empty.parent_bone = dst
        empty.matrix_basis = Matrix.Translation((0, -d.length, 0)) @ d.matrix_local.inverted() @ rest
        empty.hide_set(True)
        empty.hide_render = True
        empty.empty_display_size = 0.012
        link = native.pose.bones[b.name].constraints.new('COPY_TRANSFORMS')
        link.name = 'Student | ' + dst
        link.target = empty
    # The native finger chains inherit wrist motion. Keep a small, editable relaxed curl.
    for side, sign in [('Left', -1), ('Right', 1)]:
        for digit, bend in [('Index', 6), ('Middle', 9), ('Ring', 12), ('Pinky', 15)]:
            for i in (1, 2, 3):
                p = native.pose.bones[tags[side + 'Hand' + digit + str(i)]]
                local = p.bone.matrix_local.to_quaternion()
                angle = math.radians(sign * bend * (0.65 if i == 1 else 1))
                p.rotation_mode = 'QUATERNION'
                p.rotation_quaternion = (
                    local.inverted() @ Matrix.Rotation(angle, 3, 'Y').to_quaternion() @ local
                )
    info['studentToMixamo'] = {tags[k]: v for k, v in maps.items()}
    native.data.display_type = 'STICK'
    native.hide_set(True)
    bpy.context.scene.render.fps = 30
    action(driver, 'Idle')
    bpy.context.view_layer.update()
    return driver, pack


def fit_pack(name, pack):
    # The paired surfaces, seams and buckles must move together. Use the shoulder
    # and chest sections of each imported shirt to profile the Student straps.
    male = name == 'Remy'
    for obj in pack.objects:
        obj.shape_key_add(name='Basis')
        key = obj.shape_key_add(name='Campus fit')
        for v in key.data:
            x, y, z = v.co
            front = float(smooth(y, -0.018, 0.072))
            top = float(smooth(z, 1.315, 1.436))
            if male:
                side = (1 - float(smooth(z, 1.106, 1.192))) * (1 - float(smooth(abs(y), 0.066, 0.144)))
                v.co.z += top * (0.051 - 0.011 * front) + side * 0.052
                # Taper the lower ribbon where it crosses the inside of the elbow.
                radius = 0.151 - 0.015 * float(smooth(y, 0.047, 0.093))
                v.co.x += side * (math.copysign(radius, x) + 0.30 * (x - math.copysign(0.18, x)) - x)
                v.co.y += front * float(
                    np.interp(
                        z,
                        [1.02, 1.10, 1.16, 1.26, 1.32, 1.41, 1.45],
                        [0.012, 0.020, 0.008, 0.025, 0.024, 0.028, 0.012],
                    )
                )
                v.co.y -= float(smooth(-y, 0.018, 0.094)) * 0.023
            else:
                v.co.z += top * 0.017
                v.co.y += front * float(
                    np.interp(
                        z,
                        [1.03, 1.13, 1.18, 1.21, 1.27, 1.34, 1.41],
                        [0, 0.039, 0.054, 0.054, 0.042, 0.014, -0.002],
                    )
                )
                v.co.y += float(smooth(-y, 0, 0.085)) * 0.028
                v.co.x *= 1 - 0.115 * (1 - float(smooth(z, 1.07, 1.24))) * (
                    1 - float(smooth(-y, 0.075, 0.158))
                )
        key.value = 1
    bpy.context.view_layer.update()


def contacts(pack, roles, faces):
    objects = list(pack.objects) + [bpy.data.objects[roles[k]] for k in ('shirt', 'body', 'hair', 'pants')]
    trees = {}
    for obj in objects:
        p = points(obj, True)
        if obj.name not in faces:
            faces[obj.name] = [list(f.vertices) for f in obj.data.polygons]
        trees[obj.name] = BVHTree.FromPolygons(p.tolist(), faces[obj.name])
    return {
        k: sum(len(trees[obj.name].overlap(trees[roles[k]])) for obj in pack.objects)
        for k in ('shirt', 'body', 'hair', 'pants')
    }


def floor_bounds(meshes):
    xyz = np.vstack([points(o, True) for o in meshes])
    assert np.isfinite(xyz).all()
    return [xyz.min(0).tolist(), xyz.max(0).tolist()]


def measure(name, driver, native, pack, info, full=False):
    scene = bpy.context.scene
    meshes = [o for o in scene.objects if o.type == 'MESH' and o.name in info['skin']]
    shoes = bpy.data.objects[info['roles']['shoes']]
    tags = compact(native)
    samples = {}
    faces = {}
    for clip in CLIPS:
        take = action(driver, clip)
        frames = []
        start, stop = map(round, take.frame_range)
        for f in range(start, stop + 1):
            scene.frame_set(f)
            ends = {}
            for side in ['Left', 'Right']:
                for part, target_bone in [
                    ('Arm', 'Arm'),
                    ('ForeArm', 'Forearm'),
                    ('Hand', 'Palm'),
                    ('UpLeg', 'Thigh'),
                    ('Leg', 'Shin'),
                    ('Foot', 'Ankle'),
                ]:
                    a = native.matrix_world @ native.pose.bones[tags[side + part]].head
                    b = driver.matrix_world @ driver.pose.bones[side[0] + target_bone].head
                    ends[side + part] = float((a - b).length * 1000)
            floor = float(points(shoes, True)[:, 2].min())
            frames.append(dict(frame=f, maxJointErrorMm=max(ends.values()), shoeMinM=floor))
            if full or f in (start, (start + stop) // 2) or (clip != 'Idle' and (f - start) % 5 == 0):
                frames[-1]['backpackPairs'] = contacts(pack, info['roles'], faces)
        samples[clip] = dict(
            samples=len(frames),
            maxErrorMm=max(f['maxJointErrorMm'] for f in frames),
            soleRangeM=[fn(f['shoeMinM'] for f in frames) for fn in (min, max)],
            frames=frames,
        )
        assert samples[clip]['maxErrorMm'] < 0.01
    info['actionChecks'] = samples
    action(driver, 'Idle')
    info['posedBoundsM'] = floor_bounds(meshes)
    info['visibleHeightM'] = info['posedBoundsM'][1][2] - info['posedBoundsM'][0][2]
    print(
        'POSE',
        name,
        info['posedBoundsM'],
        [(k, v['maxErrorMm'], v['soleRangeM']) for k, v in samples.items()],
        flush=True,
    )


def setup_view(cam, h):
    cam.location = (2.3, 4.4, h * 0.56)
    cam.rotation_euler = (Vector((0, 0, h * 0.50)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.ortho_scale = h * 1.16
    scene = bpy.context.scene
    scene.camera = cam
    scene.frame_start = 0
    scene.frame_end = 180
    scene.render.filepath = '//' + scene.name + '-render.png'
    bpy.ops.object.select_all(action='DESELECT')
    for o in scene.objects:
        if o.type in ('LIGHT', 'CAMERA'):
            o.hide_set(True)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != 'VIEW_3D':
                continue
            v = area.spaces.active
            v.overlay.show_overlays = False
            v.shading.type = 'MATERIAL'
            v.region_3d.view_location = (0, 0, h * 0.5)
            v.region_3d.view_distance = 2.8
            v.region_3d.view_rotation = cam.rotation_euler.to_quaternion()
            v.region_3d.view_perspective = 'ORTHO'


def build(name, opts):
    sex, scale, count = CHARACTERS[name]
    src = HOME / 'characters' / (name + '.fbx')
    path = MODELS / (name + '-Campus.blend')
    old = OUTPUT / (name + '-fit.json')
    for folder in (MODELS, OUTPUT):
        if folder.resolve() != folder:
            raise ValueError('Linked output folder: ' + str(folder))
    for item in (path, old, OUTPUT / name):
        if item.resolve() != item:
            raise ValueError('Linked output: ' + str(item))
    if path.exists() and not opts.preview:
        if not opts.replace or not old.exists():
            raise FileExistsError(path)
        if json.loads(old.read_text('utf8')).get('blendSha256') != fingerprint(path):
            raise ValueError('Candidate has manual edits; refusing to replace it')
    sha = fingerprint(src)
    record = read_register()['assets'].get(sha, {})
    if record.get('name') != name or record.get('review') != 'confirmed':
        raise ValueError('Source registration missing or not reviewed: ' + name)
    info = dict(
        name=name,
        blender=bpy.app.version_string,
        sourceSha256=sha,
        studentSha256=fingerprint(blend_path(sex)),
        heroSha256=fingerprint(HERO),
        bodyScale=scale,
        sourceBytes=src.stat().st_size,
    )
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(
        filepath=str(src),
        use_image_search=False,
        automatic_bone_orientation=False,
        use_anim=False,
        use_custom_props=False,
    )
    scene = bpy.context.scene
    scene.name = name + ' Campus'
    (native,) = [o for o in scene.objects if o.type == 'ARMATURE']
    assert len(native.data.bones) == count
    native.name = name + ' | Mixamo skin'
    native.data.name = name + ' | Original joint hierarchy'
    original = group('01 | ' + name + ' skin')
    for o in list(scene.objects):
        for c in list(o.users_collection):
            c.objects.unlink(o)
        original.objects.link(o)
    meshes = {o.name: o for o in original.objects if o.type == 'MESH'}
    info['skin'] = {n: fingerprint_skin(o) for n, o in meshes.items()}
    info['nativeBones'] = len(native.data.bones)
    info['parents'] = {b.name: b.parent and b.parent.name for b in native.data.bones}
    info['roles'] = style(meshes, name)
    fit_rest(native, list(meshes.values()), name, info)
    driver, pack = student_driver(native, sex, scale, info)
    info['unfittedBackpackIdlePairs'] = contacts(pack, info['roles'], {})
    fit_pack(name, pack)
    cam = studio(opts.height, opts.samples)
    scene.cycles.transparent_max_bounces = 24
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.57, 0.65, 0.73, 1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0.58
    measure(name, driver, native, pack, info)
    h = info['visibleHeightM']
    scene['source_sha256'] = sha
    scene['candidate'] = 'Local campus fitting only. Mixamo source skin, Student control rig.'
    out = OUTPUT / ('preview' if opts.preview else '') / name
    out.mkdir(parents=True, exist_ok=True)
    if opts.preview:
        report(OUTPUT / (name + '-preview.json'), info)
    else:
        setup_view(cam, h)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.context.preferences.filepaths.file_preview_type = 'NONE'
        MODELS.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True, relative_remap=False)
        info.update(blendSha256=fingerprint(path), bytes=path.stat().st_size)
        report(old, info)
        bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
        scene = bpy.context.scene
        cam = scene.camera
        driver = bpy.data.objects['ShundeStudent']
        native = bpy.data.objects[name + ' | Mixamo skin']
        pack = bpy.data.collections[PACK]
        for key, value in info['skin'].items():
            obj = bpy.data.objects[key]
            assert obj.find_armature() == native and fingerprint_skin(obj) == value, key
        assert info['parents'] == {b.name: b.parent and b.parent.name for b in native.data.bones}
        info['images'] = {
            i.name: dict(size=list(i.size), packed=bool(i.packed_file))
            for i in bpy.data.images
            if i.source == 'FILE' and i.users
        }
        assert all(i['packed'] and min(i['size']) > 0 for i in info['images'].values())
        assert len(info['images']) >= 8 and not bpy.data.libraries
        measure(name, driver, native, pack, info, full=True)
    scene.render.resolution_x = round(opts.height * 0.65)
    for view, deg in [('front', 0), ('quarter', 38), ('back', 180)]:
        render(cam, out / (view + '.png'), deg, h * 0.5, h * 1.12)
    if not opts.preview:
        render(cam, out / 'side.png', 90, h * 0.5, h * 1.12)
        render(cam, out / 'face.png', 17, h * 0.895, h * 0.32)
        pack.hide_render = True
        render(cam, out / 'no-pack.png', 38, h * 0.5, h * 1.12)
        pack.hide_render = False
        scene.render.resolution_x = round(opts.height * 0.9)
        for clip, i in [('Walk', 0), ('Run', 4)]:
            action(driver, clip)
            scene.frame_set(i)
            render(cam, out / (clip + '.png'), 55, h * 0.5, h * 1.2)
        info['reopened'] = True
        report(old, info)
    assert fingerprint(src) == sha and fingerprint(blend_path(sex)) == info['studentSha256']


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--name', choices=CHARACTERS, required=True)
    parser.add_argument('--height', type=int, default=1000)
    parser.add_argument('--samples', type=int, default=16)
    parser.add_argument('--preview', action='store_true')
    parser.add_argument('--replace', action='store_true')
    options = parser.parse_args(sys.argv[sys.argv.index('--') + 1 :])
    build(options.name, options)
