'''Re-import baked GLBs, evaluate the actual skinned shoes and render key poses.'''
import argparse
import math
from pathlib import Path
import sys

import bpy
from mathutils import Matrix

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from inspect_student import studio, render
from student import LOCAL, HERO, CLIPS, TO_GLTF, digest, glb_json, report, student, target


def review(sex, clip, fixture, pictures, sequence):
    folder = 'non-mixamo' if fixture else 'fbx'
    inbox = LOCAL / 'mixamo/converted' / (folder if fixture else '')
    path = inbox / (clip+'.glb')
    meta, = glb_json(path)['animations']
    if (meta['name'] != clip or meta['extras']['targetSha256'] != digest(HERO) or
            meta['extras']['origin'].startswith('NON-MIXAMO') != fixture):
        raise ValueError('Clip, source or target mismatch')
    rig = student(sex)
    target(rig)
    rig.animation_data_clear()
    scene = bpy.context.scene
    scene.render.fps = 30
    old = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    nodes = {o.name:o for o in set(scene.objects)-old}
    if set(nodes) != set(rig.pose.bones.keys()):
        raise ValueError('Missing or extra bones in GLB')
    end = round(nodes['Pelvis'].animation_data.action.frame_range[1])
    shoes = bpy.data.objects['Soles'+sex]
    foot = [shoes.vertex_groups[v.groups[0].group].name[0] for v in shoes.data.vertices]
    rests = {}
    for b in rig.data.bones:
        rests[b.name] = b.matrix_local.inverted() @ (b.parent.matrix_local if b.parent else Matrix.Identity(4))
    frames = []
    worst = 0
    if pictures or sequence:
        camera = studio(450,4) if sequence else studio(650,8)
        scene.render.resolution_x = 360 if sequence else 520
    views = [round(end*i/4) for i in range(4)]
    for f in range(end+1):
        scene.frame_set(f)
        # The glTF importer changes both axes of empty transforms. Reconstruct Blender bone frames.
        world = {n:o.matrix_world @ TO_GLTF.inverted() for n,o in nodes.items()}
        for p in rig.pose.bones:
            parent = world[p.parent.name].inverted() if p.parent else Matrix.Identity(4)
            p.matrix_basis = rests[p.name] @ parent @ world[p.name]
        bpy.context.view_layer.update()
        worst = max(worst, max((p.head-world[p.name].translation).length for p in rig.pose.bones))
        mesh = shoes.evaluated_get(bpy.context.evaluated_depsgraph_get())
        floor = {s:min((mesh.matrix_world @ v.co).z for v in mesh.data.vertices if foot[v.index]==s) for s in 'LR'}
        def gap(key):
            return abs(rig.pose.bones['L'+key].head.z-rig.pose.bones['R'+key].head.z)
        frames.append(dict(frame=f, sole=floor, shoulderGap=gap('Arm'), ankleGap=gap('Ankle'),
                           rightLead=rig.pose.bones['RAnkle'].head.y-rig.pose.bones['LAnkle'].head.y,
                           hips=list(rig.pose.bones['Pelvis'].head)))
        if pictures and f in views:
            out = LOCAL / 'renders/animation' / folder / ('Student'+sex)
            render(camera,out / f'{clip}-{views.index(f)}.png',25 if clip=='Idle' else 68, .90, 2.12)
        if sequence and f<end:
            out = LOCAL / 'renders/animation' / folder / ('Student'+sex) / clip
            render(camera,out / f'{f:04d}.png',25 if clip=='Idle' else 68, .90, 2.12)
    base = [min(r['sole'].values()) for r in frames]
    summary = dict(clip=clip,sex=sex,origin=meta['extras']['origin'],sha256=digest(path),
                   maxJointError=worst, floorRange=[min(base),max(base)],
                   minEachFoot={s:min(r['sole'][s] for r in frames) for s in 'LR'},
                   flightFrames=sum(v>.005 for v in base[:-1]),
                   shoulderGapMax=max(r['shoulderGap'] for r in frames),
                   rightLeadStart=frames[0]['rightLead'], rightLeadMid=frames[round(end/2)]['rightLead'])
    print(summary,flush=True)
    report(LOCAL/'test-output/animation'/folder/f'Student{sex}-{clip}.json',dict(**summary,frames=frames))
    if worst>1e-5 or not all(math.isfinite(v) for v in base):
        raise ValueError('Invalid skin playback')
    if min(base)<-.001 or (clip!='Run' and max(base)>.001):
        raise ValueError('Support shoe outside the 1 mm contact tolerance')
    if clip!='Idle' and (summary['rightLeadStart']<.1 or summary['rightLeadMid']>-.1):
        raise ValueError('Unexpected step phase')
    if clip=='Run' and not summary['flightFrames']:
        raise ValueError('No flight during run')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--fixture', action='store_true')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--render', action='store_true')
    mode.add_argument('--sequence', action='store_true')
    parser.add_argument('--sex', choices=['M','F'], required=True)
    parser.add_argument('--clip', choices=CLIPS, nargs='+', default=CLIPS)
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:])
    for clip in args.clip:
        review(args.sex,clip,args.fixture,args.render,args.sequence)
