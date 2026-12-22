'''Read the editable rig and verify the runtime local bind space before baking.'''
from pathlib import Path
import hashlib
import json
import math
import struct

import bpy
from mathutils import Matrix, Quaternion, Vector


ROOT = Path(__file__).resolve().parents[2]
LOCAL = ROOT.parent / 'local'
HERO = ROOT / 'src/actors/assets/hero-toon.glb'
if not HERO.is_file():
    HERO = ROOT / 'src/hero-toon.glb'
CLIPS = ('Idle', 'Walk', 'Run')
TO_GLTF = Matrix.Rotation(-math.pi / 2, 4, 'X')


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def report(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, allow_nan=False) + '\n', encoding='utf8')


def blend_path(sex):
    for folder in ('art/characters/blender', 'art/blender/characters'):
        path = ROOT / folder / f'Student{sex}.blend'
        if path.is_file():
            return path
    raise FileNotFoundError(f'Student{sex}.blend')


def student(sex):
    path = blend_path(sex)
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    rig, = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
    if rig.name != 'ShundeStudent' or rig.matrix_world != Matrix.Identity(4):
        raise ValueError('Expected the untransformed ShundeStudent armature')
    return rig


def action(rig, name):
    a = bpy.data.actions[name]
    rig.animation_data.action = a
    rig.animation_data.action_slot = a.slots[0]
    bpy.context.scene.frame_set(int(a.frame_range[0]))
    return a


def glb_json(path):
    with path.open('rb') as f:
        magic, version, size, length, chunk = struct.unpack('<4sIII4s', f.read(20))
        if (magic, version, size, chunk) != (b'glTF', 2, path.stat().st_size, b'JSON'):
            raise ValueError('Invalid GLB header')
        return json.loads(f.read(length))


def target(rig):
    doc = glb_json(HERO)
    joints = doc['skins'][0]['joints']
    nodes = doc['nodes']
    names = [nodes[i]['name'] for i in joints]
    if not all(s['joints'] == joints for s in doc['skins']) or set(names) != set(rig.data.bones.keys()):
        raise ValueError('Skins or Blender bone set disagree')
    parents = {c: nodes[i]['name'] for i in joints for c in nodes[i].get('children', [])}
    max_error = 0
    for i in joints:
        n = nodes[i]
        b = rig.data.bones[n['name']]
        if parents.get(i) != (b.parent and b.parent.name):
            raise ValueError('Parent mismatch for ' + b.name)
        local = (b.parent.matrix_local.inverted() if b.parent else TO_GLTF) @ b.matrix_local
        x, y, z, w = n.get('rotation', (0, 0, 0, 1))
        expected = Matrix.LocRotScale(Vector(n.get('translation', (0, 0, 0))),
                                      Quaternion((w, x, y, z)), Vector(n.get('scale', (1, 1, 1))))
        max_error = max(max_error, *(abs(x) for row in local - expected for x in row))
    if max_error > 1e-5:
        raise ValueError(f'Local bind mismatch {max_error}')
    return doc, joints, max_error
