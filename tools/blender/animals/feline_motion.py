"""Bake posed paw targets to an editable quadruped rig. Angles in radians."""
import bpy
from math import sin,cos,pi,sqrt,atan2,acos
from mathutils import Vector,Quaternion
from feline_coat import ease

sides=[(-1,'L'),(1,'R')]
joints={}

def armature(scene,xyz):
    sk=bpy.data.armatures.new('Felis')
    obj=bpy.data.objects.new('ShundeFeline',sk)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    sk.display_type='STICK'
    obj.show_in_front=True
    bpy.ops.object.mode_set(mode='EDIT')
    def bone(name,parent,x,y,z):
        b=sk.edit_bones.new(name)
        b.head=xyz(x,y,z)
        # Common basis permits direct editing of sagittal F-curves.
        b.tail=b.head+xyz(0,0,-14)
        if parent: b.parent=sk.edit_bones[parent]
        joints[name]=(parent,Vector((x,y,z)))
    bone('Pelvis',None,0,232,-145)
    bone('Lumbar','Pelvis',0,233,-83)
    bone('Thorax','Lumbar',0,231,0)
    bone('Chest','Thorax',0,231,89)
    bone('Neck','Chest',0,259,162)
    bone('Head','Neck',0,323,220)
    bone('Jaw','Head',0,305,263)
    for s,k in sides:
        bone('Ear'+k,'Head',s*54,381,211)
        bone('Eye'+k,'Head',s*31,347,289)
        bone('Lid'+k,'Head',s*31,347,289)
        bone('Pupil'+k,'Eye'+k,s*31,347,297)
        bone('Scapula'+k,'Chest',s*51,275,114)
        bone('UpperFront'+k,'Scapula'+k,s*52,227,151)
        bone('LowerFront'+k,'UpperFront'+k,s*52,142,114)
        bone('PawFront'+k,'LowerFront'+k,s*52,31,157)
        bone('UpperRear'+k,'Pelvis',s*54,232,-145)
        bone('LowerRear'+k,'UpperRear'+k,s*54,148,-101)
        bone('Hock'+k,'LowerRear'+k,s*54,91,-185)
        bone('PawRear'+k,'Hock'+k,s*54,31,-148)
    for j in range(10): bone('Tail%02d'%j,'Tail%02d'%(j-1) if j else 'Pelvis',0,267,-213-j*36)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.animation_data_create()
    return obj

# Stride distance, fraction in stance, peak paw clearance, front phase lag.
gaits={'Walk':(406,.61,42,.23),'Trot':(597,.42,68,.49),'Run':(895,.275,91,.43)}
lengths=dict(Idle=96,Walk=30,Trot=20,Run=14,Sit=72,Crouch=48,Loaf=84,Side=90,
             Curl=84,Stretch=60,Groom=60,Wash=54,Scratch=42,Yawn=69,JumpUp=27,
             JumpDown=27,Rub=66,Pet=54,Play=42,Call=60,Feed=45,Listen=63,Startle=18)

def pose(mode,t):
    phase=t*pi*2
    movement=mode in gaits
    run=mode=='Run'
    stride,duty,height,lag=gaits.get(mode,(0,.6,0,0))
    rest=mode in ('Loaf','Side','Curl')
    sit=mode in ('Sit','Groom','Wash','Scratch')
    curl=mode=='Curl'
    side=mode=='Side'
    stretch=mode=='Stretch'
    feed=mode=='Feed'
    rub=mode in ('Rub','Pet')
    play=mode=='Play'
    jump=mode in ('JumpUp','JumpDown')
    spring=sin(pi*ease(t,.18,.88)) if jump else 0
    crouch=(mode=='Crouch')+.67*(mode=='Startle')
    if jump: crouch=.89*sin(pi*ease(t,0,.3))+.74*sin(pi*ease(t,.69,1))
    yawn=sin(phase*.5)**2 if mode=='Yawn' else 0
    bite=sin(phase*2)*feed
    breath=sin(phase)
    lift=4*breath-89*rest-5*side-120*sit-62*crouch-14*feed-14*play
    bend=-.52*sit+.36*stretch+.222*feed+.04*rest
    yaw=.12*rub*breath+.92*curl
    roll=1.26*side
    if movement:
        lift=-16+8*cos(phase*2) if not run else -21-16*sin(phase)
        bend=(.087*sin(phase) if run else .023*sin(phase*2))
        yaw=.05*sin(phase)
    bend+=spring*(-.34 if mode=='JumpUp' else .31)
    lift+=spring*38
    def rot(x=0,y=0,z=0):
        return Quaternion((0,1,0),y) @ Quaternion((1,0,0),x) @ Quaternion((0,0,1),z)
    Q={}; P={}; local={}
    def put(name,q,at=None):
        parent,p=joints[name]
        inv=Q[parent].inverted() if parent else Quaternion()
        base=P[parent]+Q[parent]@(p-joints[parent][1]) if parent else p
        P[name]=base if at is None else at
        Q[name]=q
        local[name]=(inv@(P[name]-base),inv@q)
    put('Pelvis',rot(.66*bend,-.5*yaw,roll),Vector((4*breath*movement,232+lift,-145-27*sit)))
    for j,name in enumerate(['Lumbar','Thorax','Chest']):
        put(name,rot(bend*(1.16 if j<2 else .88)+run*.18*cos(phase)*(-1 if j==2 else 1),yaw*(j*.68+.27),roll))
    nod=.61*rest+.105*curl+.48*stretch+1.02*feed-.26*rub+.18*play+.38*crouch
    nod+=.71*(mode in ('Wash','Groom'))-.33*yawn+.1*breath*(mode=='Listen')
    look=.33*breath*(mode=='Listen')+.24*breath*play+.62*(mode=='Groom')-.42*(mode=='Scratch')
    put('Neck',rot(nod+.045*bite,yaw*2+look*.5,roll))
    put('Head',rot(.85*nod-.26*curl+.066*bite-.16*(mode=='Call')+.03*breath,yaw*2.75+look+.25*curl,
                   roll+.17*rub*breath+.39*(mode=='Scratch')+.08*breath*(not movement)))
    put('Jaw',Q['Head']@rot(.61*yawn+.24*(mode=='Call')*max(0,sin(2*phase))+.07*feed*(1+bite)+.13*(mode=='Groom')*(1+sin(phase*3))))
    for s,k in sides:
        twitch=max(0,cos(phase+s*1.5))**18
        put('Ear'+k,Q['Head']@rot(.18*twitch-.28*rub,.37*twitch*s,-s*(.23*rub+.73*(mode=='Startle'))))
    # Aim each segment at a solved joint in armature space. Opposite pole
    # directions at the elbow and stifle preserve the characteristic zigzag.
    for front in [True,False]:
        for s,k in sides:
            key=('Front' if front else 'Rear')+k
            u=(t-(lag if front else 0)-(0 if s<0 else (.12 if run else .5)))%1
            swing=max(0,(u-duty)/(1-duty)) if movement else 0
            dz=stride*(duty*.5-u+ease(swing,0,1))
            dy=height*sin(pi*swing)**1.55+3*ease(sin(pi*swing),0,.32)
            dx=0
            if front:
                dz+=stretch*154+rest*53-33*sit+54*feed+64*spring
                dy+=spring*74
                if mode in ('Groom','Wash') and s==1:
                    dy=197+24*sin(phase*2); dz=67; dx=-6 if mode=='Groom' else -47
                if play:
                    swat=max(0,s*sin(phase))**2
                    dy+=147*swat; dz+=139*swat; dx=53*s*swat
            else:
                dz+=75*sit+56*rest-65*spring
                dy+=29*spring
                if mode=='Scratch' and s<0:
                    dy=260+20*sin(phase*5); dz=257; dx=-35
            if curl:
                dx+=181 if front else 27
                if front: dz-=154+s*38
            if side: dx+=179; dy+=32*(s+1)
            paw='Paw'+key; upper='Upper'+key; lower='Lower'+key
            target=joints[paw][1]+Vector((dx,dy,dz))
            parent=joints[upper][0]
            if front: put(parent,Q['Chest']@rot(-.0017*dz))
            hip=P[parent]+Q[parent]@(joints[upper][1]-joints[parent][1])
            hip.z+=dz*(.28 if front else .18)*movement
            ankle=target.copy()
            if not front:
                a=.55+.88*rest+.81*sit+.39*crouch+.42*sin(pi*swing)-.0023*dz*movement
                ankle+=Vector((0,70*cos(a),-70*sin(a)))
            A=(joints[lower][1]-joints[upper][1]).length
            end=paw if front else 'Hock'+k
            B=(joints[end][1]-joints[lower][1]).length
            axis=ankle-hip; span=max(axis.length,1)
            axis.normalize()
            pole=Vector((s*.09,0,-1 if front else 1))
            pole=(pole-axis*axis.dot(pole)).normalized()
            f=min(A,(span*span+A*A-B*B)/(2*span))
            knee=hip+axis*f+pole*sqrt(max(0,A*A-f*f))
            def aim(b,next_b,src,dst):
                put(b,(joints[next_b][1]-joints[b][1]).rotation_difference(dst-src),src)
            aim(upper,lower,hip,knee)
            aim(lower,end,knee,ankle)
            if not front: aim(end,paw,ankle,target)
            put(paw,rot(.21*sin(2*pi*swing)*sin(pi*swing)**2+.27*spring),target)
    for j in range(10):
        wave=sin(phase-j*.31)
        pitch=.19+.31*j/9+.13*wave
        turn=.24+.39*wave
        if movement: pitch=.12+.1*wave-.05*j
        if rub or mode=='Call': pitch=1.24+.51*sin(j*.32)+.12*wave
        if rest or sit:
            pitch=-.45+.06*j
            turn=(.71+.26*j+.08*wave)*(-1 if curl else 1)
        put('Tail%02d'%j,rot(0,turn)@rot(pitch))
    return local

def animate(scene,rig,xyz):
    for name,count in lengths.items():
        count*=2
        action=bpy.data.actions.new(name)
        action.use_fake_user=True
        rig.animation_data.action=action
        prev={}
        for frame in sorted(set(range(0,count,1 if name in gaits else 4))|{count}):
            for key,(p,q) in pose(name,frame/count).items():
                bone=rig.pose.bones[key]
                bone.location=xyz(*p)
                quat=Quaternion((q.w,q.x,-q.z,q.y))
                if key in prev and quat.dot(prev[key])<0: quat.negate()
                prev[key]=quat
                bone.rotation_quaternion=quat
                bone.keyframe_insert('location',frame=frame,group=key)
                bone.keyframe_insert('rotation_quaternion',frame=frame,group=key)
    rig.animation_data.action=bpy.data.actions['Idle']
    scene.frame_start,scene.frame_end=0,192
    scene.frame_set(0)
