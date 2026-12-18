'''Evaluate a clothed FBX against a Student template. Keep all results local.'''
import argparse
import math
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from student import ROOT, LOCAL, HERO, student, target, report, blend_path, glb_json
from inspect_student import studio, render
from retarget import bone_map
from source_register import HOME, fingerprint, read_register

VIEWS = [('front',0),('three-quarter',45),('left',-90),('back',180),('right',90)]


def geometry(o):
    mesh = o.data
    rig = o.find_armature()
    groups = {g.index for g in o.vertex_groups if rig and g.name in rig.data.bones}
    unweighted = over = max_count = 0
    error = 0
    for v in mesh.vertices:
        values = [g.weight for g in v.groups if g.group in groups and g.weight>0]
        unweighted += not values
        over += len(values)>4
        max_count = max(max_count,len(values))
        error = max(error,abs(1-sum(values)))
    return dict(vertices=len(mesh.vertices),triangles=sum(len(p.vertices)-2 for p in mesh.polygons),
                materials=[slot.name for slot in o.material_slots],uvLayers=list(mesh.uv_layers.keys()),
                colors=list(mesh.color_attributes.keys()),rig=rig and rig.name,unweighted=unweighted,
                maxInfluences=max_count,overFour=over,maxWeightError=error,
                morphs=list(mesh.shape_keys.key_blocks.keys()) if mesh.shape_keys else [])


def textures(meshes):
    table,materials = {},{}
    for material in {slot.material for o in meshes for slot in o.material_slots if slot.material}:
        refs = []
        for node in material.node_tree.nodes if material.node_tree else []:
            if node.type!='TEX_IMAGE':
                continue
            image = node.image
            if image is None:
                refs.append(None)
                continue
            refs.append(image.name)
            if image.name in table:
                continue
            path = Path(bpy.path.abspath(image.filepath)).resolve()
            packed = image.packed_file
            external = path.is_relative_to(HOME.resolve()) and path.is_file()
            kind = 'packed' if packed else 'external' if external else 'missing-or-outside-local'
            size = packed.size if packed else path.stat().st_size if external else 0
            w,h = image.size[:] if packed or external else (0,0)
            table[image.name] = dict(storage=kind,bytes=size,width=w,height=h,decoded=bool(w*h),
                                     colorSpace=image.colorspace_settings.name,rgba8Bytes=w*h*4)
        materials[material.name] = refs
    return table,materials


def vertex_colors(meshes,restore):
    # FBX can carry a color layer without linking it into the imported material graph.
    unlinked = set()
    for obj in meshes:
        attr = obj.data.color_attributes.active_color
        if not attr:
            continue
        for mat in obj.data.materials:
            if not mat or not mat.node_tree:
                continue
            nodes = mat.node_tree.nodes
            shader = next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
            if shader and not shader.inputs['Base Color'].is_linked:
                unlinked.add(mat.name)
                if restore:
                    paint = nodes.new('ShaderNodeVertexColor')
                    paint.layer_name = attr.name
                    mat.node_tree.links.new(paint.outputs['Color'],shader.inputs['Base Color'])
    return sorted(unlinked)


def size_probe(meshes,rigs):
    # Measure a static skinned GLB including materials and textures without keeping a raw asset copy.
    root = LOCAL/'temp/animation-probe'
    root.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=root) as folder:
        file = Path(folder)/'size.glb'
        bpy.ops.object.select_all(action='DESELECT')
        for obj in meshes+rigs:
            obj.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,
                                  export_animations=False,export_skins=True,export_morph=True,
                                  export_cameras=False,export_lights=False)
        gltf = glb_json(file)
        size = file.stat().st_size
        return dict(bytes=size,base64Bytes=4*((size+2)//3),images=len(gltf.get('images',[])),
                    skins=len(gltf.get('skins',[])),meshes=len(gltf.get('meshes',[])))


def bounds(meshes):
    dg = bpy.context.evaluated_depsgraph_get()
    points = [o.matrix_world @ v.co for o in meshes for v in o.evaluated_get(dg).data.vertices]
    if not points:
        raise ValueError('FBX has no visible mesh vertices. Download With Skin')
    lo,hi = [Vector([fn(v[i] for v in points) for i in range(3)]) for fn in (min,max)]
    if hi.z-lo.z<1e-5:
        raise ValueError('Zero height')
    return (hi+lo)*.5, hi-lo


def photos(folder, center, dimensions, degrees, opts):
    cam = studio(opts.height,opts.samples)
    scene = bpy.context.scene
    scene.render.resolution_x = opts.height
    span = max(dimensions.z, math.hypot(dimensions.x,dimensions.y))*1.12
    for label,angle in VIEWS:
        render(cam,folder/(label+'.png'),degrees+angle,center.z,span,center.xy)


def montage(folder):
    ffmpeg = shutil.which('ffmpeg')
    if not ffmpeg:
        return False
    inputs = [arg for group in ('student','candidate') for view,_ in VIEWS
              for arg in ('-i',str(folder/group/(view+'.png')))]
    layout = ('[0:v][1:v][2:v][3:v][4:v]hstack=inputs=5[a];[5:v][6:v][7:v][8:v][9:v]hstack=inputs=5[b];'
              '[a][b]vstack=inputs=2,scale=2400:960')
    subprocess.run([ffmpeg,'-v','error','-y',*inputs,'-filter_complex',layout,'-frames:v','1',
                    str(folder/'comparison.png')],check=True,cwd=ROOT)
    return True


def evaluate(sex,filename,opts):
    base = HOME/('non-mixamo/characters' if opts.fixture else 'characters')
    path = (base/filename).resolve()
    if not path.is_relative_to(base.resolve()) or path.suffix.lower()!='.fbx' or not path.is_file():
        raise FileNotFoundError(path)
    sha = fingerprint(path)
    group = 'non-mixamo' if opts.fixture else 'fbx'
    label = f'{sex}-{sha[:12]}'
    if opts.vertex_colors and not opts.fixture:
        label += '-colors'
    output = LOCAL/'test-output/animation/candidates'/group/(label+'.json')
    folder = LOCAL/'renders/animation/candidates'/group/label
    record = read_register()['assets'].get(sha,{}) if not opts.fixture else {}
    original = student(sex)
    original.data.pose_position='REST'
    bpy.context.view_layer.update()
    doc,joints,err = target(original)
    student_order = [doc['nodes'][i]['name'] for i in joints]
    visible = [o for o in bpy.context.scene.objects if o.type=='MESH' and not o.hide_render]
    center,dims = bounds(visible)
    baseline = dict(sha256=fingerprint(blend_path(sex)),heroSha256=fingerprint(HERO),heroBytes=HERO.stat().st_size,
                    dimensions=list(dims),meshes=len(visible),bindError=err,joints=student_order,
                    triangles=sum(len(p.vertices)-2 for o in visible for p in o.data.polygons))
    if opts.render:
        photos(folder/'student',center,dims,0,opts)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(path),use_image_search=False,automatic_bone_orientation=False,
                             use_custom_props=False,use_anim=True,anim_offset=0)
    scene = bpy.context.scene
    rigs = [o for o in scene.objects if o.type=='ARMATURE']
    meshes = [o for o in scene.objects if o.type=='MESH' and not o.hide_render]
    for o in scene.objects:
        if o.type=='LIGHT':
            o.hide_render=True
    if not opts.fixture and any(r.name.startswith('OwnedTest') for r in rigs):
        raise ValueError('Owned fixture in external candidate folder')
    for r in rigs:
        r.data.pose_position='REST'
    bpy.context.view_layer.update()
    checks = []
    data = dict(sha256=sha,file=path.relative_to(HOME).as_posix(),sourceBytes=path.stat().st_size,
                origin='NON-MIXAMO: owned FBX' if opts.fixture else 'External FBX',sex=sex,
                sourceReview=record.get('review'),sourceName=record.get('name'),blender=bpy.app.version_string,
                student=baseline,flags=checks,armatures={},actions={a.name:list(a.frame_range) for a in bpy.data.actions})
    if len(rigs)!=1:
        checks.append('Expected one armature')
    heading = 0
    for r in rigs:
        mapping,missing = bone_map(r)
        parents = {b.name:b.parent and b.parent.name for b in r.data.bones}
        data['armatures'][r.name] = dict(count=len(parents),parents=parents,missing=missing,
                                         mapped={k:b.name for k,b in mapping.items()},
                                         rootBones=[n for n,p in parents.items() if p is None],
                                         sameNames=set(parents)==set(student_order))
        if missing:
            checks.append('Incomplete source mapping')
        if all(n in mapping for n in ('LThigh','RThigh')):
            axis = r.matrix_world.to_3x3() @ (mapping['RThigh'].bone.head_local-mapping['LThigh'].bone.head_local)
            heading = -math.degrees(math.atan2(axis.y,axis.x))
        else:
            checks.append('Unknown front axis, inspect views')
    if not meshes:
        checks.append('Missing geometry, download With Skin')
        report(output,data)
        raise ValueError(checks[-1])
    restore = opts.fixture or opts.vertex_colors
    unused = vertex_colors(meshes,restore)
    data.update(unlinkedColorMaterials=unused,connectedForPreview=bool(restore and unused))
    if unused and not restore:
        checks.append('Vertex colors not connected, compare with --vertex-colors')
    center,dims = bounds(meshes)
    geo = {o.name:geometry(o) for o in meshes}
    images,materials = textures(meshes)
    totals = {key:sum(item[key] for item in geo.values()) for key in ('vertices','triangles','unweighted','overFour')}
    data.update(geometry=geo,meshCount=len(meshes),totals=totals,materials=materials,images=images,
                dimensions=list(dims),heading=heading,triangleRatio=totals['triangles']/baseline['triangles'],
                textureBytes=sum(i['bytes'] for i in images.values()),rgba8Bytes=sum(i['rgba8Bytes'] for i in images.values()))
    if totals['unweighted'] or any(v['maxWeightError']>.001 for v in geo.values()):
        checks.append('Review skin weights and rigid accessories')
    if totals['overFour']:
        checks.append('More than four influences per vertex')
    if not images:
        checks.append('No image textures, inspect material and vertex colors')
    if any(not i['decoded'] for i in images.values()) or any(None in refs for refs in materials.values()):
        checks.append('Unresolved image texture')
    if not opts.fixture and record.get('review')!='confirmed':
        checks.append('Source review pending')
    if not any(a['sameNames'] for a in data['armatures'].values()):
        checks.append('Different bone names, not a drop-in Student skin')
    try:
        data['staticGlb'] = size_probe(meshes,rigs)
    except (RuntimeError,ValueError,OSError) as exc:
        checks.append('Size probe failed: '+str(exc))
    report(output,data)
    if opts.render:
        photos(folder/'candidate',center,dims,heading,opts)
        data['montage'] = montage(folder)
        data['views'] = folder.relative_to(ROOT).as_posix()
        report(output,data)
    print(output,totals,checks,flush=True)


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--male',default='Male.fbx')
    parser.add_argument('--female',default='Female.fbx')
    parser.add_argument('--sex',choices=['M','F','both'],default='both')
    parser.add_argument('--fixture',action='store_true')
    parser.add_argument('--vertex-colors',action='store_true')
    parser.add_argument('--render',action='store_true')
    parser.add_argument('--height',type=int,default=800)
    parser.add_argument('--samples',type=int,default=10)
    opts = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    for sex,file in [('M',opts.male),('F',opts.female)]:
        if opts.sex in ('both',sex):
            evaluate(sex,f'Student{sex}.fbx' if opts.fixture else file,opts)
