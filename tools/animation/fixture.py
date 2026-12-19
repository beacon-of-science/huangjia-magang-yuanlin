'''Build a non-Mixamo FBX exercise from our own StudentM actions.'''
import math
from pathlib import Path
import sys

import bpy
from mathutils import Quaternion

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from student import LOCAL, CLIPS, student, action, report, digest, blend_path


def exercise():
    original = student('M')
    scene = bpy.context.scene
    out = LOCAL / 'mixamo/non-mixamo'
    out.mkdir(parents=True, exist_ok=True)
    names = {'Pelvis':'Hips', 'Spine':'Spine', 'Chest':'Spine2', 'Neck':'Neck', 'Skull':'Head'}
    for side in ('Left', 'Right'):
        for dst, src in zip(('Clavicle','Arm','Forearm','Palm','Thigh','Shin','Ankle','Toe'),
                            ('Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase')):
            names[side[0]+dst] = side+src
    data = bpy.data.armatures.new('OwnedTest')
    fbx = bpy.data.objects.new('OwnedTest', data)
    scene.collection.objects.link(fbx)
    bpy.ops.object.select_all(action='DESELECT')
    fbx.select_set(True)
    bpy.context.view_layer.objects.active = fbx
    bpy.ops.object.mode_set(mode='EDIT')
    corrections = {}
    for n, label in names.items():
        b = original.data.bones[n]
        test = data.edit_bones.new('mixamorig:'+label)
        if b.parent:
            test.parent = data.edit_bones['mixamorig:'+names[b.parent.name]]
        # Encode outstretched arms and different local axes in the source rest skeleton.
        arm = n[1:] in ('Arm','Forearm','Palm')
        lift = Quaternion((0,1,0), (1 if n[0]=='L' else -1)*math.pi/2) if arm else Quaternion()
        test.head = test.parent.tail if arm else b.head_local
        test.tail = test.head + lift @ (b.tail_local-b.head_local)
        test.roll = .38
        corrections[n] = lift.inverted()
    bpy.ops.object.mode_set(mode='OBJECT')
    fbx.rotation_euler.z = math.pi
    fbx.scale = (1.17,)*3
    bpy.context.view_layer.update()
    bpy.ops.export_scene.fbx(filepath=str(out / 'TPose.fbx'), use_selection=True,
                             object_types={'ARMATURE'}, add_leaf_bones=False, bake_anim=False)
    fbx.animation_data_create()
    for name in CLIPS:
        src = action(original, 'Reference.'+name if 'Reference.'+name in bpy.data.actions else name)
        scene.frame_start, scene.frame_end = map(int, src.frame_range)
        fbx.animation_data.action = bpy.data.actions.new('Owned_'+name)
        rest = {n:data.bones['mixamorig:'+label].matrix_local.to_quaternion() for n,label in names.items()}
        prev = {}
        for frame in range(scene.frame_start, scene.frame_end+1):
            scene.frame_set(frame)
            posed = {}
            for n,label in names.items():
                p = fbx.pose.bones['mixamorig:'+label]
                b = original.pose.bones[n]
                delta = b.matrix.to_quaternion() @ b.bone.matrix_local.to_quaternion().inverted()
                posed[n] = delta @ corrections[n] @ rest[n]
                if b.parent:
                    parent = b.parent.name
                    q = rest[n].inverted() @ rest[parent] @ posed[parent].inverted() @ posed[n]
                else:
                    p.location = rest[n].inverted() @ (b.head-b.bone.head_local)
                    p.keyframe_insert('location', frame=frame)
                    q = rest[n].inverted() @ posed[n]
                if n in prev and prev[n].dot(q)<0:
                    q.negate()
                prev[n] = q
                p.rotation_quaternion = q
                p.keyframe_insert('rotation_quaternion', frame=frame)
        path = out / (name+'.fbx')
        bpy.ops.export_scene.fbx(filepath=str(path), use_selection=True, object_types={'ARMATURE'},
                                 add_leaf_bones=False, bake_anim_use_nla_strips=False,
                                 bake_anim_use_all_actions=False, bake_anim_simplify_factor=0)
    report(out / 'source.json', dict(origin='NON-MIXAMO: StudentM.blend', sha256=digest(blend_path('M')),
                                     files={n:digest(out / (n+'.fbx')) for n in (*CLIPS, 'TPose')}))


if __name__ == '__main__':
    exercise()
