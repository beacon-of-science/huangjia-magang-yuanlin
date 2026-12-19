'''Stage the reviewed game-specific takes in the editable Student rigs for verification.'''
from pathlib import Path
import json
import sys
import bpy

sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from student import CLIPS, HERO, LOCAL, blend_path, digest, student, target, action

campus = '--campus' in sys.argv
semester = '--semester' in sys.argv
assert not (semester and campus)
takes = json.loads(Path(__file__).with_name('semester-takes.json').read_bytes()) if semester else {}
names = tuple(takes) if semester else ('Tread','Wave') if campus else CLIPS
folder = LOCAL/'mixamo/converted'
if campus:folder = folder/'campus'
if semester:folder = folder/'semester'
pack = json.loads((folder/'packing.json').read_bytes())
assert pack['source']=='retargeted FBX' and digest(HERO)==pack['base']
assert digest(folder/'hero-toon.glb')==pack['sha256']
assert {c['name'] for c in pack['changes'] if c['changed']==32}==set(names)
bpy.context.preferences.filepaths.save_version=0
for sex in 'MF':
    rig=student(sex)
    target(rig)
    for name in names:
        record=json.loads((folder/(name+'.json')).read_bytes())
        library=folder/(name+'.blend')
        assert digest(library)==record['blenderAction']['sha256']
        assert record['targetSha256']==pack['base'] and record['fingerChains']==10
        assert record['sha256']==next(c['source'] for c in pack['changes'] if c['name']==name)
        with bpy.data.libraries.load(str(library),link=False) as (src,dst):
            assert src.actions==['Student.'+name] and not src.objects and not src.meshes
            dst.actions=list(src.actions)
        take=dst.actions[0]
        assert take['sourceSha256']==record['sourceSha256']
        original=bpy.data.actions.get(name)
        if not original:
            assert name=='Wave' or name in takes and takes[name]['base']!=name
        elif 'Reference.'+name not in bpy.data.actions:
            original.name='Reference.'+name
            original.use_fake_user=True
        else:
            if 'sourceSha256' not in original:
                raise ValueError('Preserve manual edits on '+name)
            bpy.data.actions.remove(original)
        take.name=name
        take.use_fake_user=True
        action(rig,name)
    action(rig,'Idle')
    staged=LOCAL/'exports'/('semester-actions' if semester else 'campus-actions' if campus else 'student-actions')/blend_path(sex).name
    staged.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(staged),compress=True,copy=True,relative_remap=False)
    print(staged,digest(staged),flush=True)
