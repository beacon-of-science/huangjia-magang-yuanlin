'''Run in Blender background mode. Never save changes to the source scene.'''
import argparse
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from student import ROOT, LOCAL, HERO, action, blend_path, digest, report, student, target


def inspect(rig, sex):
    doc, joints, error = target(rig)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    visible = [o for o in meshes if not o.hide_render]
    errors = []
    stats = {}
    for o in meshes:
        groups = {g.index for g in o.vertex_groups if g.name in rig.data.bones}
        weights = [[g.weight for g in v.groups if g.group in groups and g.weight > 0] for v in o.data.vertices]
        unweighted = sum(not w for w in weights)
        weight_error = max(abs(1 - sum(w)) for w in weights)
        if o.find_armature() != rig or unweighted or weight_error > 1e-4:
            errors.append(o.name)
        stats[o.name] = dict(visible=not o.hide_render, vertices=len(weights),
                             triangles=sum(len(p.vertices)-2 for p in o.data.polygons),
                             unweighted=unweighted, maxWeightError=weight_error,
                             maxInfluences=max(map(len, weights)), materials=[m.name for m in o.material_slots],
                             morphs=list(o.data.shape_keys.key_blocks.keys()) if o.data.shape_keys else [])
    images = {i.name: dict(packed=bool(i.packed_file), storedPath=i.filepath,
                           externalPresent=Path(bpy.path.abspath(i.filepath)).is_file(), size=list(i.size))
              for i in bpy.data.images if i.source == 'FILE'}
    missing = [k for k,v in images.items() if not v['packed'] and not v['externalPresent']]
    dg = bpy.context.evaluated_depsgraph_get()
    points = [o.matrix_world @ v.co for o in visible for v in o.evaluated_get(dg).data.vertices]
    summary = dict(source=blend_path(sex).relative_to(ROOT).as_posix(), sha256=digest(blend_path(sex)),
                   blender=bpy.app.version_string, heroSha256=digest(HERO), rig=rig.name,
                   bindMaxError=error, joints=[doc['nodes'][i]['name'] for i in joints],
                   parents={b.name:b.parent and b.parent.name for b in rig.data.bones},
                   actions={a.name:list(a.frame_range) for a in bpy.data.actions},
                   fps=bpy.context.scene.render.fps, visibleMeshes=len(visible), meshes=len(meshes),
                   visibleTriangles=sum(stats[o.name]['triangles'] for o in visible),
                   idleBounds=[[fn(p[k] for p in points) for k in range(3)] for fn in (min,max)],
                   weightErrors=errors, missingImages=missing, images=images, geometry=stats)
    report(LOCAL / 'test-output/animation' / f'Student{sex}.json', summary)
    print({k:v for k,v in summary.items() if k not in ('geometry','images','parents','actions','joints')})
    if errors or missing or not any(o.name == 'Student'+sex for o in visible):
        raise ValueError('Inspect skin, image or template errors in report')


def studio(height, samples):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = True
    scene.render.resolution_x = round(height * .60)
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.film_transparent = False
    scene.world = bpy.data.worlds.new('Studio')
    scene.world.color = (.62,.68,.76)
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    bpy.ops.object.camera_add()
    scene.camera = cam = bpy.context.object
    cam.data.type = 'ORTHO'
    for xyz, energy, size, color in [((-2,3,3.5),180,2.2,(1,.93,.85)),
                                     ((2,2,1.8),80,2,(.84,.93,1)), ((1,-2,3),200,1.6,(1,1,1))]:
        bpy.ops.object.light_add(type='AREA', location=xyz)
        lamp = bpy.context.object
        lamp.data.energy, lamp.data.size, lamp.data.color = energy, size, color
        lamp.rotation_euler = (Vector((0,0,1))-lamp.location).to_track_quat('-Z','Y').to_euler()
    return cam


def render(cam, path, degrees, height=.88, span=1.98, centre_xy=(0,0)):
    scene = bpy.context.scene
    camera_angle = math.radians(degrees)
    centre = Vector((*centre_xy,height))
    cam.location = centre + Vector((4*math.sin(camera_angle),4*math.cos(camera_angle),0))
    cam.rotation_euler = (centre-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale = span
    path.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--sex', choices=['M','F'], required=True)
    parser.add_argument('--render', action='store_true')
    parser.add_argument('--height', type=int, default=1000)
    parser.add_argument('--samples', type=int, default=12)
    opts = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    rig = student(opts.sex)
    action(rig, 'Idle')
    inspect(rig, opts.sex)
    if opts.render:
        # Match the game's default sage dye. The editable mesh keeps its neutral vertex colours.
        if opts.sex == 'F':
            top = bpy.data.objects['StudentF']
            mat = top.active_material = top.active_material.copy()
            tree = mat.node_tree
            base = tree.nodes['Principled BSDF'].inputs['Base Color']
            dye = tree.nodes.new('ShaderNodeMixRGB')
            dye.blend_type = 'MULTIPLY'
            dye.inputs[0].default_value = 1
            dye.inputs[2].default_value = tuple(((c+14.025)/(b+14.025))**2.4 for c,b in zip((177,182,158),(255,251,239)))+(1,)
            tree.links.new(base.links[0].from_socket,dye.inputs[1])
            tree.links.new(dye.outputs[0],base)
        cam = studio(opts.height, opts.samples)
        out = LOCAL / 'renders/animation' / ('Student'+opts.sex)
        for name, degrees in [('front',0), ('left',-90), ('back',180), ('right',90), ('three-quarter',45)]:
            render(cam, out / (name+'.png'), degrees)
        render(cam, out / 'portrait.png', 15, 1.56, .52)


if __name__ == '__main__':
    main()
