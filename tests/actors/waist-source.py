'''Check garment weights and authored arm motion in both editable files against the runtime GLB.'''
import math
import json
from pathlib import Path
import struct
import sys

import bpy
import numpy as np
from mathutils import Quaternion
from mathutils.kdtree import KDTree

sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools/animation'))
from student import LOCAL, HERO, student, target, action, digest, report, blend_path

binary=HERO.read_bytes()
start=28+struct.unpack_from('<I',binary,12)[0]


def accessor(doc,index):
    a=doc['accessors'][index]
    view=doc['bufferViews'][a['bufferView']]
    assert 'sparse' not in a and 'byteStride' not in view
    offset=start+view.get('byteOffset',0)+a.get('byteOffset',0)
    size={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]
    kind={5121:'u1',5123:'<u2',5126:'<f4'}[a['componentType']]
    return np.frombuffer(binary,kind,count=a['count']*size,offset=offset).reshape(-1,size)


def compare_skin(doc,part):
    obj=bpy.data.objects[part]
    node,=[n for n in doc['nodes'] if n.get('name')==part]
    names=[doc['nodes'][j]['name'] for j in doc['skins'][node['skin']]['joints']]
    primitive,=doc['meshes'][node['mesh']]['primitives']
    p,j,w=[accessor(doc,primitive['attributes'][k]) for k in ('POSITION','JOINTS_0','WEIGHTS_0')]
    verts=obj.data.vertices
    tree=KDTree(len(verts))
    weights=np.zeros((len(verts),len(names)))
    for v in verts:
        tree.insert((v.co.x,v.co.z,-v.co.y),v.index)
        for g in v.groups:
            weights[v.index,names.index(obj.vertex_groups[g.group].name)]=g.weight
    tree.balance()
    weights/=weights.sum(axis=1,keepdims=True)
    max_error=0
    max_distance=0
    for i,point in enumerate(p):
        expected=np.bincount(j[i],weights=w[i],minlength=len(names))
        # Export may split seam vertices, so match both position and skin instead of vertex IDs.
        matched=tree.find_range(point,1e-6)
        assert matched,(part,i,point)
        error,distance=min((float(np.abs(weights[k]-expected).max()),d) for _,k,d in matched)
        max_error=max(max_error,error)
        max_distance=max(max_distance,distance)
    return dict(vertices=len(p),maxWeightError=max_error,maxPositionErrorM=max_distance)


def compare_animation(doc,rig,name):
    clip,=[a for a in doc['animations'] if a['name']==name]
    take=action(rig,name)
    scene=bpy.context.scene
    arms={s+n for s in 'LR' for n in ['Arm','Forearm','Palm',*(f'Digit{i}' for i in range(5))]}
    tracks={}
    for c in clip['channels']:
        joint=doc['nodes'][c['target']['node']]['name']
        if joint not in arms or c['target']['path']!='rotation':continue
        sampler=clip['samplers'][c['sampler']]
        times=accessor(doc,sampler['input'])[:,0]
        tracks[joint]=dict(zip(np.rint(times*scene.render.fps/scene.render.fps_base).astype(int),accessor(doc,sampler['output'])))
    assert tracks.keys()==arms
    worst=0
    n=0
    for frame in sorted(set().union(*tracks.values())):
        assert take.frame_range[0]<=frame<=take.frame_range[1]
        scene.frame_set(int(frame))
        for joint,keys in tracks.items():
            if frame not in keys:continue
            bone=rig.pose.bones[joint]
            local=(bone.parent.matrix.inverted() @ bone.matrix).to_quaternion()
            x,y,z,w=keys[frame]
            diff=local.rotation_difference(Quaternion((w,x,y,z)))
            worst=max(worst,math.degrees(2*math.atan2(math.hypot(diff.x,diff.y,diff.z),abs(diff.w))))
            n+=1
    return dict(tracks=len(tracks),keys=n,maxAngularErrorDegrees=worst)


result=dict(hero=digest(HERO),blender=bpy.app.version_string,templates={})
semester='--semester' in sys.argv
clips=['Idle','Walk','Run','Sprint','Slow Walk','Walk Start','Fast Walk','Jog','Hard Stop']
if semester:
    takes=json.loads((Path(__file__).resolve().parents[2]/'tools/animation/semester-takes.json').read_bytes())
    clips+=['Wave','Tread',*(name for name in takes if name not in clips)]
for sex in 'MF':
    rig=student(sex)
    doc,joints,error=target(rig)
    entry=dict(sha256=digest(blend_path(sex)),bindError=error,bones=len(joints),
               skin={part:compare_skin(doc,part+sex) for part in ('Student','Jeans')},
               arms={clip:compare_animation(doc,rig,clip) for clip in clips})
    result['templates'][sex]=entry
    print(sex,entry,flush=True)
report(LOCAL/'test-output'/('semester/arms.json' if semester else 'phase2/waist/source.json'),result)
for e in result['templates'].values():
    assert all(v['maxWeightError']<1e-4 for v in e['skin'].values())
    assert all(v['maxAngularErrorDegrees']<.01 for v in e['arms'].values())
assert digest(HERO)==result['hero']
