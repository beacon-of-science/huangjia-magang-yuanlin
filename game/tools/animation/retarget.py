'''Bake a local FBX action onto the current Student rig, without editing either asset.'''
import argparse
import json
import math
from pathlib import Path
import re
import sys

import bpy
from mathutils import Quaternion, Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from animation_glb import encode
from student import LOCAL, HERO, TO_GLTF, CLIPS, student, target, report, digest, action


def imported(path):
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.fbx(filepath=str(path), anim_offset=0, use_image_search=False,
                             automatic_bone_orientation=False, use_custom_props=False)
    objects = set(bpy.context.scene.objects) - before
    rig, = [o for o in objects if o.type == 'ARMATURE']
    if rig.name.startswith('OwnedTest') and path.parent.name != 'non-mixamo':
        raise ValueError('Fixture FBX is restricted to --fixture')
    for obj in objects:
        obj.hide_render = True
    table,missing = bone_map(rig)
    if missing:
        raise ValueError(f'{path.name} missing {missing}')
    return rig,table


def bone_map(rig):
    lookup = {}
    for b in rig.pose.bones:
        key = re.sub(r'^mixamorig\d*[:_]?','',b.name.split('|')[-1],flags=re.I).lower()
        if key in lookup:
            raise ValueError('Ambiguous source joint '+key)
        lookup[key] = b
    table = dict(Pelvis='Hips', Spine='Spine', Chest='Spine2' if 'spine2' in lookup else 'Spine1',
                 Neck='Neck', Skull='Head')
    for side in ('Left','Right'):
        for src,dst in [('Shoulder','Clavicle'),('Arm','Arm'),('ForeArm','Forearm'),('Hand','Palm'),
                        ('UpLeg','Thigh'),('Leg','Shin'),('Foot','Ankle'),('ToeBase','Toe')]:
            table[side[0]+dst] = side+src
    missing = [label for label in table.values() if label.lower() not in lookup]
    return {k:lookup[label.lower()] for k,label in table.items() if label.lower() in lookup}, missing


def pose(rig, mapping):
    return {k:rig.matrix_world @ b.matrix for k,b in mapping.items()}


def authored_action(rig,clip):
    name = 'Reference.'+clip
    return action(rig,name if name in bpy.data.actions else clip)


def finger_chains(rig):
    lookup = {re.sub(r'^mixamorig\d*[:_]?', '', b.name.split('|')[-1], flags=re.I):b for b in rig.pose.bones}
    chains = {}
    for side in ('Left','Right'):
        for i,part in enumerate(('Index','Middle','Ring','Pinky','Thumb')):
            nodes = [lookup.get(f'{side}Hand{part}{j}') for j in (1,2,3)]
            if not all(nodes):
                return {}
            chains[side[0]+'Digit'+str(i)] = nodes
    return chains


def hand_rotation(name,nodes):
    # X Bot exports flexion on local X. Thumb opposition also changes the other two axes.
    angles = [b.matrix_basis.to_quaternion().to_euler('XYZ') for b in nodes]
    sign = 1 if name[0]=='R' else -1
    if name.endswith('4'):
        curl = min(.72, .13 + .48*sum(a.magnitude for a in map(Vector,angles))/3)
        spread = max(-.08,min(.08,angles[0].z*sign*.35))
    else:
        bend = sum(a.x*w for a,w in zip(angles,(.43,.38,.19)))
        curl = min(.97,max(.09,.075+.68*bend))
        spread = max(-.035,min(.035,angles[0].z*sign*.19))
    return Quaternion((1,0,0),spread) @ Quaternion((0,0,1),sign*curl)


def calibration(bind, bones):
    def span(a,b):
        return bind[b].translation - bind[a].translation

    axis = span('LThigh','RThigh')
    align = Quaternion((0,0,1), -math.atan2(axis.y,axis.x))
    if span('Pelvis','Skull').z <= 0 or axis.length < 1e-6:
        raise ValueError('Source must be upright')
    correction = {k:Quaternion() for k in bind}
    ratios = []
    for s in 'LR':
        upper = align @ span(s+'Arm',s+'Forearm').normalized()
        if upper.x * (-1 if s=='L' else 1) < .65:
            raise ValueError('Check the matching T pose in ../local/mixamo/characters/TPose.fbx')
        for a,b in [('Arm','Forearm'),('Forearm','Palm'),('Thigh','Shin'),('Shin','Ankle')]:
            segment = span(s+a,s+b)
            if segment.length < 1e-6:
                raise ValueError('Degenerate source bone '+s+a)
            dest = bones[s+b].head_local-bones[s+a].head_local
            correction[s+a] = dest.rotation_difference(align @ segment)
        correction[s+'Palm'] = correction[s+'Forearm']
        length = sum(span(s+a,s+b).length for a,b in [('Thigh','Shin'),('Shin','Ankle')])
        ratios.append((bones[s+'Thigh'].length+bones[s+'Shin'].length)/length)
    return align, correction, sum(ratios)/2


def local_rotation(b):
    return (b.parent.matrix.inverted() @ b.matrix if b.parent else TO_GLTF @ b.matrix).to_quaternion()


def sample(target_rig, source, mapping, bind, clip, fixture, window=None):
    scene = bpy.context.scene
    src = source.animation_data.action if source.animation_data else None
    if not src:
        raise ValueError('FBX contains no active armature action')
    start, end = src.frame_range
    if window:
        if not start <= window[0] < window[1] <= end:
            raise ValueError(f'Trim {window} outside {src.frame_range}')
        start,end = window
    fps = scene.render.fps / scene.render.fps_base
    if end <= start or not 0 < fps <= 240:
        raise ValueError('Invalid action range or FPS')
    frames = round((end-start)*30/fps)
    if not 3 <= frames <= 3600:
        raise ValueError('Expected a single cycle, sampled at 30 fps')
    bones = target_rig.data.bones
    align, correction, scale = calibration(bind, bones)
    basis = {k:m.to_quaternion().inverted() @ align.inverted() @ correction[k]
             @ bones[k].matrix_local.to_quaternion() for k,m in bind.items()}
    owned = authored_action(target_rig,clip)
    fingers = {} if fixture else finger_chains(source)
    samples = []
    max_rotation_error = max_position_error = 0
    for i in range(frames+1):
        f = start+(end-start)*i/frames
        scene.frame_set(math.floor(f),subframe=f-math.floor(f))
        current = pose(source,mapping)
        hands = {name:hand_rotation(name,chain) for name,chain in fingers.items()}
        global_q = {k:align @ m.to_quaternion() @ basis[k] for k,m in current.items()}
        pelvis = bones['Pelvis'].head_local + scale*(align @ (current['Pelvis'].translation-bind['Pelvis'].translation))
        position = TO_GLTF @ pelvis
        # Keep the wardrobe, pack and hair controls on the original character.
        t = owned.frame_range[0] + (owned.frame_range[1]-owned.frame_range[0])*i/frames
        scene.frame_set(math.floor(t), subframe=t-math.floor(t))
        local = {b.name:local_rotation(b) for b in target_rig.pose.bones}
        local.update(hands)
        for k,value in global_q.items():
            parent = bones[k].parent
            q = (global_q[parent.name].inverted() if parent else TO_GLTF.to_quaternion()) @ value
            q.normalize()
            if fixture:
                delta = local[k].rotation_difference(q)
                angle = 2*math.atan2(math.hypot(delta.x,delta.y,delta.z),abs(delta.w))
                max_rotation_error = max(max_rotation_error,angle)
            local[k] = q
        if fixture:
            max_position_error = max(max_position_error,(pelvis-target_rig.pose.bones['Pelvis'].head).length)
        samples.append((position,local))
    stats = dict(fps=fps, sourceFrames=[start,end], unitScale=scale,
                 yawDegrees=math.degrees(align.to_euler().z),
                 mapping={b.name:k for k,b in mapping.items()},
                 fingerMapping={k:[b.name for b in v] for k,v in fingers.items()},
                 secondary=sorted(set(bones.keys())-set(mapping)-set(fingers)))
    if fixture:
        stats.update(maxRotationErrorRad=max_rotation_error,maxPositionErrorM=max_position_error)
        print('FBX round trip',clip,max_rotation_error,max_position_error,flush=True)
        if max_rotation_error > 1e-4 or max_position_error > 1e-5:
            raise ValueError('Self-test failed to recover the owned action')
    return samples, (end-start)/fps, stats


def close_loop(samples):
    p0, q0 = samples[0]
    p1, q1 = samples[-1]
    delta = p1-p0
    corrections = {k:q1[k].rotation_difference(q0[k]) for k in q0}
    angle = max(2*math.atan2(math.hypot(q.x,q.y,q.z),abs(q.w)) for q in corrections.values())
    if angle > math.radians(35) or abs(delta.y) > .15:
        raise ValueError('Select one complete cyclic take before retargeting')
    for i,(p,rotations) in enumerate(samples):
        t = i/(len(samples)-1)
        p -= delta*t
        for n,q in rotations.items():
            rotations[n] = (q @ Quaternion().slerp(corrections[n],t*t*(3-2*t))).normalized()
            if i and samples[i-1][1][n].dot(rotations[n]) < 0:
                rotations[n].negate()
    if any(abs(q1[n].dot(q0[n]))<.999999 for n in q0):
        raise ValueError('Failed to close the rotation loop')
    for k in (0,2):
        centre = sum(p[k] for p,_ in samples[:-1])/(len(samples)-1)
        for p,_ in samples:
            p[k] -= centre
    return dict(originalTravel=list(delta),originalSeamDegrees=math.degrees(angle))


def contacts(rig, samples, clip):
    # SolesM/F are rigidly weighted to the ankles. Sample the real tread vertices in ankle space.
    bones = rig.data.bones
    shoes = bpy.data.objects['SolesM']
    tread = {'LAnkle':[],'RAnkle':[]}
    for v in shoes.data.vertices:
        weight, = v.groups
        name = shoes.vertex_groups[weight.group].name
        if abs(weight.weight-1)>1e-5:
            raise ValueError('Soles need a skinned contact solver')
        tread[name].append(bones[name].matrix_local.inverted() @ shoes.matrix_world @ v.co)
    offsets = {b.name:b.parent.matrix_local.inverted() @ b.head_local for b in bones if b.parent}
    floor, lead = [], []
    for pos,rot in samples[:-1]:
        ys = []
        contact = math.inf
        for s in 'LR':
            point = TO_GLTF.inverted() @ pos
            q = TO_GLTF.to_quaternion().inverted() @ rot['Pelvis']
            for part in ('Thigh','Shin','Ankle'):
                point += q @ offsets[s+part]
                q = q @ rot[s+part]
            contact = min(contact,point.z+min((q @ v).z for v in tread[s+'Ankle']))
            ys.append(point.y)
        lead.append(ys[1]-ys[0])
        floor.append(contact)
    count = len(lead)
    # Omit the closing key when changing phase. Phase 0 is the right landing in avatar-gait.js.
    start = 0
    if clip != 'Idle':
        if min(lead)>-.10 or max(lead)<.10:
            raise ValueError('Left/right leg swing not found')
        start = max(range(count), key=lambda i:lead[i]-2*max(0,floor[i]))
        if lead[0] > .95*max(lead) and floor[0]<.01:
            start = 0
        if lead[(start+round(count/2))%count] >= -.10:
            raise ValueError('Trim the FBX to one full stride')
    # Walk/idle stay in contact. Run retains the measured flight above its stance baseline.
    ground = max(0,sorted(floor)[count//4]) if clip=='Run' else 0
    for (pos,_),height in zip(samples,floor):
        pos.y -= min(height,ground) if clip=='Run' else height
    cycle = samples[start:-1]+samples[:start]
    samples[:] = cycle + [(cycle[0][0].copy(),cycle[0][1].copy())]
    for i,(_,qs) in enumerate(samples[1:]):
        for k,q in qs.items():
            if samples[i][1][k].dot(q)<0:
                qs[k] = -q
    return dict(preGroundRange=[min(floor),max(floor)],phaseOffsetFrames=start)


def fit_student(rig, clip, samples):
    # Align the authored clothing envelope with the mocap contact phase, not the FBX frame numbers.
    reference = authored_action(rig,clip)
    start,end = reference.frame_range
    bones = rig.pose.bones
    flare = {'Idle':0, 'Walk':5, 'Run':3}[clip]
    weights = {'Pelvis':.12, 'Spine':.52, 'Chest':.52, 'Neck':.42, 'Skull':.45,
               'Clavicle':.4, 'Arm':.72, 'Forearm':.85, 'Palm':.85}
    if clip=='Idle':
        weights.update(Pelvis=0, Clavicle=0, Neck=.06, Skull=.06, Spine=.3, Chest=.35, Thigh=.12, Shin=.12, Ankle=.12, Toe=.12)
    elif clip=='Run':
        weights.update(Pelvis=.04, Spine=.1, Chest=.28, Arm=.5, Forearm=.64, Clavicle=.25)
    for i,(pos,rots) in enumerate(samples):
        t = start + (end-start)*i/(len(samples)-1)
        bpy.context.scene.frame_set(math.floor(t),subframe=t-math.floor(t))
        for name in rots:
            part = name[1:] if name[0] in 'LR' else name
            if part not in weights:
                continue
            authored = local_rotation(bones[name])
            r = authored.slerp(rots[name],weights[part])
            if name.endswith('Arm') and flare:
                axis = bones[name].bone.matrix_local.to_quaternion().inverted() @ Vector((0,1 if name[0]=='L' else -1,0))
                r = r @ Quaternion(axis,math.radians(flare))
            rots[name] = r.normalized()
        if clip=='Idle':
            # Retain breathing and yaw, remove the lateral lean from the standing shoulder line.
            chest = bones['Chest'].bone
            spine = rots['Pelvis'] @ rots['Spine']
            world = spine @ rots['Chest']
            across = world @ (chest.matrix_local.to_quaternion().inverted() @ Vector((1,0,0)))
            level = Vector((across.x,0,across.z)).normalized()
            rots['Chest'] = (spine.inverted() @ across.rotation_difference(level) @ world).normalized()
            pos.x *= .25
            pos.z *= .25
        if i:
            for k,q in rots.items():
                if q.dot(samples[i-1][1][k])<0:
                    q.negate()
    return dict(armClearanceDegrees=flare,reference=clip,levelIdleShoulders=clip=='Idle',sourceWeights=weights)


def bake_action(rig, name, samples, out, provenance):
    # Convert local glTF curves into editable pose-bone deltas on the production rest rig.
    clip = bpy.data.actions.new('Student.'+name)
    clip.use_fake_user = True
    for key,value in provenance.items():
        clip[key] = value
    rig.animation_data.action = clip
    root = rig.pose.bones['Pelvis']
    controls = {'EyeL','EyeR','JawControl'}
    bones = [b for b in rig.pose.bones if b.name not in controls]
    rest = {b.name:((b.parent.bone.matrix_local.inverted() if b.parent else TO_GLTF)
                    @ b.bone.matrix_local).to_quaternion().inverted() for b in bones}
    root_inv = (TO_GLTF @ root.bone.matrix_local).inverted()
    for i,(pos,rotations) in enumerate(samples):
        root.location = root_inv @ pos
        root.keyframe_insert('location',frame=i,group='Pelvis')
        for bone in bones:
            bone.rotation_mode = 'QUATERNION'
            bone.rotation_quaternion = (rest[bone.name] @ rotations[bone.name]).normalized()
            bone.keyframe_insert('rotation_quaternion',frame=i,group=bone.name)
    for curve in clip.layers[0].strips[0].channelbags[0].fcurves:
        for key in curve.keyframe_points:
            key.interpolation = 'LINEAR'
    library = out / (name+'.blend')
    bpy.data.libraries.write(str(library),{clip},fake_user=True,compress=True)
    # A single action library should be appendable on either Student, including in a fresh session.
    worst_angle = worst_position = 0.
    for sex in 'MF':
        rig = student(sex)
        with bpy.data.libraries.load(str(library),link=False) as (src,dst):
            if src.actions != ['Student.'+name] or src.objects or src.meshes:
                raise ValueError('Unexpected content in action library')
            dst.actions = list(src.actions)
        take = dst.actions[0]
        rig.animation_data.action = take
        rig.animation_data.action_slot = take.slots[0]
        for i,(pos,rotations) in enumerate(samples):
            bpy.context.scene.frame_set(i)
            worst_position = max(worst_position,(TO_GLTF @ rig.pose.bones['Pelvis'].head-pos).length)
            for bone in rig.pose.bones:
                if bone.name in controls:
                    continue
                q = local_rotation(bone).rotation_difference(rotations[bone.name])
                worst_angle = max(worst_angle,2*math.atan2(math.hypot(q.x,q.y,q.z),abs(q.w)))
    if worst_position > .00001 or worst_angle > .0001:
        raise ValueError(f'Blender action differs from bake: {worst_position} m, {worst_angle} rad')
    return dict(file=library.name,sha256=digest(library),frames=len(samples),
                maxPositionErrorM=worst_position,maxRotationErrorRad=worst_angle)


def campus_take(name):
    # The second batch was exported on Megan. Its bone axes differ from X Bot.
    home = LOCAL / 'mixamo'
    title = {'Tread':'Treading Water', 'Wave':'Waving Gesture'}[name]
    path, reference = home/'animations'/(title+'.fbx'), home/'characters/Megan.fbx'
    register = json.loads((home/'source-register.json').read_bytes())['assets']
    for file in (path,reference):
        entry = register[digest(file)]
        if entry['character']!='Megan' or entry['review']!='confirmed' or file.relative_to(home).as_posix() not in entry['paths']:
            raise ValueError('Unconfirmed Megan source '+file.name)
    rig = student('M')
    doc,joints,error = target(rig)
    ref,_ = imported(reference)
    source,mapping = imported(path)
    # Skin and motion exports store different rest poses. Compare segment lengths
    # in metres, then use the animation armature's own T pose for local axes.
    def lengths(rig):
        return {b.name.split(':')[-1]:(rig.matrix_world.to_3x3() @ (b.head_local-b.parent.head_local)).length
                for b in rig.data.bones if b.parent}
    expected,actual = lengths(ref),lengths(source)
    if len(expected)!=64 or actual.keys()!=expected.keys() or any(abs(actual[k]-v)>.00001 for k,v in expected.items()):
        raise ValueError('Mismatched Megan skeleton '+path.name)
    bind = {k:source.matrix_world @ b.bone.matrix_local for k,b in mapping.items()}
    base = 'Idle' if name=='Wave' else 'Tread'
    samples,seconds,stats = sample(rig,source,mapping,bind,base,False)
    if len(stats['fingerMapping'])!=10 or abs(stats['fps']-30)>.001:
        raise ValueError('Expected two complete hands sampled at 30 fps')
    stats.update(close_loop(samples))
    # The lake solver owns the waterline. Keep the gentle vertical oscillation.
    height = sum(p.y for p,_ in samples[:-1])/(len(samples)-1)
    idle = authored_action(rig,base)
    for i,(p,rots) in enumerate(samples):
        f = idle.frame_range[0]+(idle.frame_range[1]-idle.frame_range[0])*i/(len(samples)-1)
        bpy.context.scene.frame_set(math.floor(f),subframe=f-math.floor(f))
        if name=='Tread':
            p.y = .79+p.y-height
            for k in ('Spine','Chest','Neck','Skull'):
                rots[k] = local_rotation(rig.pose.bones[k]).slerp(rots[k],.76).normalized()
        else:
            # Keep standing foot contacts. The player and residents sample only upper-body channels.
            p[:] = TO_GLTF @ rig.pose.bones['Pelvis'].head
            for k in rots:
                if k=='Pelvis' or k[1:] in ('Thigh','Shin','Ankle','Toe'):
                    rots[k] = local_rotation(rig.pose.bones[k])
                elif k in ('Spine','Chest','Neck','Skull'):
                    rots[k] = local_rotation(rig.pose.bones[k]).slerp(rots[k],.48).normalized()
        for k,q in rots.items():
            if i and samples[i-1][1][k].dot(q)<0:q.negate()
    if name=='Wave' and not any(a['name']==name for a in doc['animations']):
        template = next(a for a in doc['animations'] if a['name']=='Idle')
        doc['animations'].append({**template,'name':name})
    out = home/'converted/campus'
    out.mkdir(parents=True,exist_ok=True)
    provenance = dict(origin='User-supplied FBX',sourceSha256=digest(path),targetSha256=digest(HERO),
                      referenceSha256=digest(reference),fingerChains=10)
    data = encode(doc,joints,name,samples,seconds,provenance)
    stats['blenderAction'] = bake_action(rig,name,samples,out,provenance)
    glb = out/(name+'.glb')
    glb.write_bytes(data)
    report(out/(name+'.json'),dict(clip=name,**provenance,**stats,bindError=error,duration=seconds,
           keys=len(samples),bytes=len(data),sha256=digest(glb)))
    print(name,len(samples),seconds,stats['originalSeamDegrees'],digest(glb),flush=True)


def semester_take(name, spec):
    home = LOCAL/'mixamo'
    path = home/'animations'/(spec['file']+'.fbx')
    reference = home/'characters/TPose.fbx'
    assets = json.loads((home/'source-register.json').read_bytes())['assets']
    for file in (path, reference):
        entry = assets[digest(file)]
        if entry['character']!='X Bot' or entry['review']!='confirmed' or file.relative_to(home).as_posix() not in entry['paths']:
            raise ValueError('Unconfirmed X Bot source '+file.name)
    rig = student('M')
    doc,joints,error = target(rig)
    ref,ref_map = imported(reference)
    if ref.animation_data and ref.animation_data.action:
        bpy.context.scene.frame_set(round(ref.animation_data.action.frame_range[0]))
    bind = pose(ref,ref_map)
    source,mapping = imported(path)
    base,mode = spec['base'],spec['mode']
    samples,seconds,stats = sample(rig, source, mapping, bind, base, False, spec.get('range'))
    if len(stats['fingerMapping'])!=10 or abs(stats['fps']-30)>.001:
        raise ValueError('Expected two complete hands sampled at 30 fps')
    loop = mode in ('gait','talk','seated')
    stats.update(loop=loop, originalTravel=list(samples[-1][0]-samples[0][0]), mode=mode)
    count = len(samples)-1
    owned = authored_action(rig,base)
    def original(u):
        if mode=='seated':u=.52
        f = owned.frame_range[0]+u*(owned.frame_range[1]-owned.frame_range[0])
        bpy.context.scene.frame_set(math.floor(f),subframe=f-math.floor(f))
        return TO_GLTF @ rig.pose.bones['Pelvis'].head, {b.name:local_rotation(b) for b in rig.pose.bones}
    reference_samples = [original(i/count) for i in range(count+1)]
    if mode=='gait':
        # Align the support phase with the existing distance-driven foot solver.
        def difference(offset):
            return sum(1-abs(reference_samples[i][1][bone].dot(samples[(i+offset)%count][1][bone]))
                       for i in range(count) for bone in ('LThigh','RThigh','LShin','RShin'))
        shift = min(range(count),key=difference)
        stats['phaseOffsetFrames']=shift
        cycle = samples[shift:count]+samples[:shift]
        samples = cycle+[(cycle[0][0].copy(),cycle[0][1].copy())]
    for i,((p,rots),(origin,neutral)) in enumerate(zip(samples,reference_samples)):
        u=i/count
        # World travel, seat height and ballistic lift are already applied by the game.
        if mode in ('impact','recovery'):
            p.x=p.z=0
            p.y=max(.14,min(.97,p.y))
        else:
            p[:]=origin
        for bone,q in rots.items():
            part = bone[1:] if bone[0] in 'LR' else bone
            if bone in stats['secondary']:
                w=0
            elif mode in ('impact','recovery'):
                w=1
            elif part in ('Thigh','Shin','Ankle','Toe') or bone=='Pelvis':
                w=.72 if mode=='jump' and bone!='Pelvis' else .24 if mode=='gait' and bone!='Pelvis' else 0
            elif part in ('Spine','Chest','Neck','Skull','Clavicle'):
                w=.42
            elif part.startswith('Digit'):
                w=.9
            else:
                w=.66 if mode in ('gait','landing','stop') else .82
            if name=='Seated Talk':
                # Fade the cropped gesture back to the same seated rest at both ends.
                w*=min(1.,min(i,count-i)/15.)
            rot=neutral[bone].slerp(q,w).normalized()
            if i and rot.dot(samples[i-1][1][bone])<0:rot.negate()
            rots[bone]=rot
    if loop:
        stats['originalSeamDegrees']=close_loop(samples)['originalSeamDegrees']
    if not any(a['name']==name for a in doc['animations']):
        template=next(a for a in doc['animations'] if a['name']==base)
        doc['animations'].append({**template,'name':name})
    out=home/'converted/semester'
    out.mkdir(parents=True,exist_ok=True)
    provenance=dict(origin='User-supplied FBX',sourceSha256=digest(path),targetSha256=digest(HERO),
                    referenceSha256=digest(reference),fingerChains=10)
    data=encode(doc,joints,name,samples,seconds,provenance)
    stats['blenderAction']=bake_action(rig,name,samples,out,provenance)
    glb=out/(name+'.glb')
    glb.write_bytes(data)
    report(out/(name+'.json'),dict(clip=name,**provenance,**stats,bindError=error,duration=seconds,
           keys=len(samples),bytes=len(data),sha256=digest(glb)))
    print(name,len(samples),seconds,digest(glb),flush=True)


def convert(name, fixture):
    home = LOCAL / 'mixamo'
    path = home / ('non-mixamo' if fixture else 'animations') / (name+'.fbx')
    reference = home / ('non-mixamo' if fixture else 'characters') / 'TPose.fbx'
    out = home / 'converted' / ('non-mixamo' if fixture else '')
    missing = [str(p) for p in (reference,path) if not p.is_file()]
    if missing:
        raise FileNotFoundError(', '.join(missing))
    rig = student('M')
    doc,joints,error = target(rig)
    ref,ref_map = imported(reference)
    if ref.animation_data and ref.animation_data.action:
        bpy.context.scene.frame_set(round(ref.animation_data.action.frame_range[0]))
    bind = pose(ref,ref_map)
    source,mapping = imported(path)
    samples,seconds,stats = sample(rig,source,mapping,bind,name,fixture)
    stats.update(close_loop(samples))
    stats.update(contacts(rig,samples,name))
    if not fixture:
        stats['fit'] = fit_student(rig,name,samples)
        stats['fitGround'] = contacts(rig,samples,name)
    provenance = dict(origin='NON-MIXAMO: StudentM exercise' if fixture else 'User-supplied FBX',
                      sourceSha256=digest(path),targetSha256=digest(HERO),
                      referenceSha256=digest(reference))
    if stats['fingerMapping']:
        provenance['fingerChains'] = len(stats['fingerMapping'])
    data = encode(doc,joints,name,samples,seconds,provenance)
    out.mkdir(parents=True,exist_ok=True)
    stats['blenderAction'] = bake_action(rig,name,samples,out,provenance)
    glb = out / (name+'.glb')
    glb.write_bytes(data)
    report(out / (name+'.json'), dict(clip=name, **provenance, **stats, bindError=error,
                                      duration=seconds, keys=len(samples), bytes=len(data), sha256=digest(glb)))
    print(glb,seconds,len(data))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--fixture',action='store_true')
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--clip',choices=CLIPS,nargs='+')
    group.add_argument('--campus',action='store_true')
    group.add_argument('--semester',nargs='*')
    opts = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    if opts.semester is not None:
        if opts.fixture:parser.error('Select a separate fixture batch')
        takes=json.loads(Path(__file__).with_name('semester-takes.json').read_bytes())
        for name in opts.semester or takes:semester_take(name,takes[name])
    elif opts.campus:
        if opts.fixture:parser.error('The Megan batch cannot use fixture inputs')
        for name in ('Tread','Wave'):campus_take(name)
    else:
        for name in opts.clip or CLIPS:
            convert(name,opts.fixture)
