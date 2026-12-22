'''Export the project's own clothed templates to exercise skinned FBX import offline.'''
import sys
from pathlib import Path
import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from student import LOCAL, student, action


def build(sex):
    out = LOCAL / 'mixamo/non-mixamo/characters'
    out.mkdir(parents=True,exist_ok=True)
    rig = student(sex)
    action(rig,'Idle')
    rig.name = 'OwnedTest'+sex
    rig.animation_data_clear()
    bpy.ops.object.select_all(action='DESELECT')
    # FBX needs a direct color texture input. The other materials retain the vertex colors.
    mat = bpy.data.materials['Portrait'+sex]
    nodes = mat.node_tree.nodes
    image = nodes['Image Texture'].image
    portrait = out / ('portrait-'+sex+'.png')
    portrait.write_bytes(image.packed_file.data)
    nodes['Image Texture'].image = bpy.data.images.load(str(portrait),check_existing=False)
    mat.node_tree.links.new(nodes['Image Texture'].outputs['Color'],nodes['Principled BSDF'].inputs['Base Color'])
    for o in bpy.context.scene.objects:
        if not o.hide_render and o.type in ('ARMATURE','MESH'):
            o.select_set(True)
    labels = dict(Pelvis='Hips',Spine='Spine',Chest='Spine2',Neck='Neck',Skull='Head')
    for side in ('Left','Right'):
        labels.update({side[0]+key:side+label for key,label in zip(
            ('Arm','Forearm','Clavicle','Palm','Thigh','Shin','Ankle','Toe'),
            ('Arm','ForeArm','Shoulder','Hand','UpLeg','Leg','Foot','ToeBase'))})
    for name,value in labels.items():
        rig.data.bones[name].name = 'mixamorig:'+value
    bpy.context.view_layer.update()
    bpy.ops.export_scene.fbx(filepath=str(out / ('Student'+sex+'.fbx')),use_selection=True,
                             object_types={'ARMATURE','MESH'},apply_unit_scale=True,add_leaf_bones=False,
                             bake_anim=False,path_mode='COPY',embed_textures=True,use_mesh_modifiers=False)


for sex in 'MF':
    build(sex)
