"""Blender -b -t 4 -P tools/blender/animals/herd-model.py. Game +Z faces forward."""
from pathlib import Path
from math import sin, cos, pi, atan2, acos, hypot, exp
import bpy, bmesh
from mathutils import Vector, Quaternion, noise
import numpy as np

ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'art/animals/blender'
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.fps=30
bpy.context.preferences.filepaths.save_version=0
tau=2*pi
sides=[(-1,'L'),(1,'R')]

def vec(x,y,z): return Vector((x,-z,y))
def clamp(x): return min(1,max(0,x))
def mix(a,b,u): return tuple(i*(1-u)+j*u for i,j in zip(a,b))
def fade(u,a,b):
    t=clamp((u-a)/(b-a))
    return t*t*(3-2*t)

class Surface:
    def __init__(self):
        self.points=[]
        self.faces=[]
        self.colors=[]
        self.groups=[]

    def mesh(self,name):
        geo=bpy.data.meshes.new(name)
        geo.from_pydata([vec(*p) for p in self.points],[],self.faces)
        bm=bmesh.new()
        bm.from_mesh(geo)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(geo)
        bm.free()
        ob=bpy.data.objects.new(name,geo)
        scene.collection.objects.link(ob)
        bpy.context.view_layer.objects.active=ob
        ob.select_set(True)
        return ob

    def rings(self,rows,n,fn,bone=None,paint=None):
        start=len(self.points)
        for j,row in enumerate(rows):
            for i in range(n):
                a=tau*i/n
                self.points.append(fn(row,cos(a),sin(a)))
                self.colors.append(paint(j,cos(a),sin(a)) if callable(paint) else paint)
                self.groups.append(bone(j) if callable(bone) else bone)
                if j:
                    k=start+j*n+i
                    l=start+j*n+(i+1)%n
                    self.faces.append((k-n,l-n,l,k))
        self.faces.extend([tuple(range(start,start+n)),tuple(range(len(self.points)-n,len(self.points)))])

    def along(self,rows,n=24,bone=None,paint=None):
        def fn(r,c,s):
            z,lo,hi,w,*x=r
            return ((x[0] if x else 0)+w*c*(1-.105*s),lo+(hi-lo)*(.5+.5*s),z)
        self.rings(rows,n,fn,bone,paint)

    def vertical(self,rows,n=16,bone=None,paint=None):
        self.rings(rows,n,lambda r,c,s:(r[1]+c*r[3],r[0],r[2]+s*r[4]),bone,paint)

    def bead(self,bone,paint,x,y,z,w,h,d,n=12):
        self.along([(z+d*sin(a),y-h*cos(a),y+h*cos(a),w*cos(a),x)
                    for a in (-1.51,-1.08,-.56,0,.56,1.08,1.51)],n,bone,paint)

def body(lamb):
    skin=Surface()
    skin.along([(-.59,.72,.85,.067),(-.55,.61,.94,.161),(-.46,.527,1.012,.219),
                (-.36,.495,1.025,.242),(-.23,.466,.994,.218),(-.09,.414,.977,.24),
                (.062,.389,.975,.256),(.193,.408,.995,.244),(.32,.444,1.02,.228),
                (.43,.485,.967,.209),(.516,.574,.881,.155),(.55,.65,.806,.081)],36)
    skin.along([(.29,.539,.986,.179),(.441,.546,1.043,.19),(.513,.61,1.063,.166),
                (.62,.743,1.094,.13),(.727,.85,1.084,.117),(.79,.888,1.042,.103)])
    w=.82 if lamb else 1
    skin.along([(.617,.948,1.084,.064),(.667,.87,1.15,.115*w),(.731,.838,1.174,.158*w),
                (.792,.844,1.171,.163*w),(.839,.843,1.147,.149*w),(.879,.835,1.087,.125*w),
                (.914,.827,1.027,.105*w),(.978,.819,.97,.089*w),
                (1.018,.822,.937,.093*w),(1.048,.83,.9,.071*w)],32)
    for s,_ in sides:
        for front in [True,False]:
            x=s*.151
            rows=[(.049,x,.33 if front else -.369,.043,.048),(.111,x,.316 if front else -.384,.045,.049),
                  (.153,x,.322 if front else -.394,.031,.037),(.251,x,.343 if front else -.407,.035,.039),
                  (.316,x,.365 if front else -.404,.048,.055),(.356,x,.353 if front else -.389,.045,.062),
                  (.438,x,.318 if front else -.333,.066,.09),(.524,x,.284 if front else -.308,.079,.129),
                  (.661,x,.347 if front else -.355,.104,.158),(.78,x*.94,.33 if front else -.372,.097,.147),
                  (.924,x*.74,.313 if front else -.392,.079,.094)]
            skin.vertical(rows)
    ob=skin.mesh('Hide')
    # Weld the shoulder, neck, limbs and poll into a single deformable surface.
    ob.data.remesh_voxel_size=.013
    bpy.ops.object.voxel_remesh()
    sm=ob.modifiers.new('Relax','SMOOTH')
    sm.factor=.68
    sm.iterations=5
    bpy.ops.object.modifier_apply(modifier=sm.name)
    dec=ob.modifiers.new('Curvature','DECIMATE')
    dec.ratio=min(1,(28500 if lamb else 23400)/(len(ob.data.polygons)*2))
    bpy.ops.object.modifier_apply(modifier=dec.name)
    return paint_body(ob,lamb)

def paint_body(ob,lamb):
    skin=Surface()
    normals=[v.normal.copy() for v in ob.data.vertices]
    for v,normal in zip(ob.data.vertices,normals):
        x,nz,y=v.co
        z=-nz
        fleece=fade(y,.3,.52)*(1-fade(z,.61,.75)*(1-fade(y,1.08,1.16)))
        fur=noise.noise(v.co*22)+.27*noise.noise(v.co*44)
        if lamb:
            v.co+=normal*((.032+.016*fur)*fleece)
        elif z>.74:
            v.co-=normal*(.009*exp(-((z-.84)/.049)**2-((y-1.019)/.04)**2))
        x,nz,y=v.co
        z=-nz
        skin.points.append((x,y,z))
        skin.groups.append(weights(x,y,z))
        if lamb:
            coat=mix((.163,.083,.049),(.94,.855,.695),clamp(fleece+.18*fur))
        else:
            mark=noise.noise(v.co*3.7)+.13*noise.noise(v.co*8)+.026*fur
            black=fade(mark+.11+.31*sin(z*10.7)+.3*fade(y,.58,.93),-.145,.257)
            black*=fade(y+.056*mark,.215,.259)
            if z>.56:
                black=fade(abs(x)+.017*mark,.006+.043*fade(y,.95,1.12),.058+.043*fade(y,.95,1.12))
                black*=fade(z,.992,.945)
            coat=mix((.98,.935,.827),(.048,.029,.024),black)
        shade=(.84+.16*normal.z+.065*fur)*(.86+.14*fade(y,.33,.7))
        skin.colors.append(tuple(clamp(c*shade) for c in coat))
    skin.faces=[tuple(p.vertices) for p in ob.data.polygons]
    bpy.data.objects.remove(ob,do_unlink=True)
    return skin

def weights(x,y,z):
    if z>.27 and y>.445:
        head=fade(z,.626,.728)
        neck=fade(z+.11*(y-.76),.32,.667)*fade(y,.445,.647)
        if neck>.001 or head>.001:
            return {'Head':head,'Neck':neck*(1-head),'Chest':(1-neck)*(1-head)}
    a=fade(z,-.31,.01)
    b=fade(z,.01,.32)
    torso={'Pelvis':1-a,'Spine':a-b,'Chest':b}
    if abs(z)<.114 or y>.91: return torso
    influence=fade(abs(z),.114,.236)*fade(abs(x),.039,.123)*fade(y,.876,.489)
    if y<.388: influence=1
    prefix=('F' if z>0 else 'H')+('R' if x>0 else 'L')
    p=fade(y,.456,.599)
    q=fade(y,.26,.374)
    r=fade(y,.074,.145)
    result={k:v*(1-influence) for k,v in torso.items()}
    for name,f in zip(['Upper','Lower','Cannon','Hoof'],[p,q-p,r-q,1-r]):
        result[prefix+name]=f*influence
    return result

def detail(m,lamb):
    dark=(.015,.008,.006)
    hair=(.112,.052,.029) if lamb else (.039,.021,.014)
    pink=(.378,.177,.117) if lamb else (.756,.35,.25)
    w=.735 if lamb else 1
    m.along([(.775,.836,.892,.074*w),(.863,.792,.856,.094*w),(.94,.77,.843,.083*w),
             (1.015,.772,.82,.08*w),(1.048,.791,.815,.045*w)],20,'Jaw',hair if lamb else (.76,.611,.469))
    m.along([(.898,.815,.844,.078*w),(.992,.796,.846,.091*w),(1.058,.812,.833,.06*w)],16,'Head',dark)
    m.along([(.97,.818,.921,.094*w),(1.019,.813,.935,.116*w),(1.053,.814,.924,.11*w),
             (1.084,.829,.905,.086*w),(1.094,.849,.886,.054*w)],24,'Head',(.062,.035,.03) if lamb else pink)
    for s,k in sides:
        ea=[(.107,1.069,.732,.039,.026),(.166,1.075,.719,.045,.033),(.213,1.077,.71,.064,.036),
            (.281,1.082,.69,.071,.033),(.34,1.098,.68,.049,.023),(.385,1.13,.674,.009,.006)]
        def ear(r,c,t):
            x,y,z,h,d=r
            return (s*x,y+c*h-(x-.106)*(.42 if lamb else .02),z+t*d+.026*c*c)
        m.rings(ea,18,ear,'Ear'+k,lambda j,c,t:mix(hair,pink,fade(t,.29,.72)*fade(j,.5,2)*fade(j,5,3.5)))
        if not lamb:
            m.vertical([(1.11,.093*s,.72,.039,.043),(1.16,.106*s,.714,.033,.031),
                        (1.202,.12*s,.707,.021,.019),(1.232,.138*s,.704,.004,.004)],14,'Head',(.63,.45,.276))
        m.bead('Head',dark,.061*s*w,.88,1.079,.022*w,.016,.009)
        x=(.108 if lamb else .132)*s
        m.bead('Head',hair,x*.954,1.022,.841,.035,.041,.046)
        m.bead('Head',(.005,.003,.002),x,1.021,.847,.034,.028,.033,18)
        m.bead('Head',(.225,.106,.036),x+.012*s,1.019,.861,.023,.021,.024)
        m.bead('Head',(.006,.003,.002),x+.015*s,1.021,.869,.023,.013,.019)
        m.bead('Head',(1,.965,.895),x+.023*s,1.031,.881,.005,.005,.005,8)
        for f in [-1,1]:
            z=.33 if f==1 else -.369
            bone=('F' if f==1 else 'H')+k+'Hoof'
            for j in [-1,1]:
                x=s*.151+.023*j
                m.vertical([(0,x,z+.022,.021,.067),(.009,x,z+.022,.024,.071),
                            (.038,x,z+.014,.025,.061),(.065,x,z,.021,.046),(.08,x,z,.014,.031)],12,bone,
                           lambda i,c,t:mix(dark,(.116,.081,.052),.21+.14*i))
    rows=[(.914,0,-.52,.045,.048),(.84,0,-.58,.033,.038),(.722,0,-.61,.026,.028),
          (.57,0,-.625,.019,.021),(.434,0,-.633,.026,.025),(.36,0,-.64,.043,.039),(.254,0,-.658,.009,.01)]
    if lamb: rows=[(.934,0,-.53,.062,.067),(.84,0,-.604,.075,.069),(.737,0,-.636,.062,.065),(.676,0,-.643,.032,.036)]
    m.vertical(rows,14,lambda j:'Tail'+str(min(3,max(0,j-1))),(.85,.725,.55) if lamb else hair)

arm=bpy.data.armatures.new('Pasture')
rig=bpy.data.objects.new('Pasture',arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')

def bone(name,parent,start,end):
    b=arm.edit_bones.new(name)
    b.head=vec(*start)
    b.tail=vec(*end)
    if parent: b.parent=arm.edit_bones[parent]

bone('Pelvis',None,(0,.75,-.36),(0,.75,-.135))
bone('Spine','Pelvis',(0,.75,-.135),(0,.75,.172))
bone('Chest','Spine',(0,.75,.172),(0,.77,.31))
bone('Neck','Chest',(0,.77,.31),(0,.99,.75))
bone('Head','Neck',(0,.99,.75),(0,.872,1.034))
bone('Jaw','Head',(0,.852,.805),(0,.794,1.025))
tail=[(.91,-.532),(.786,-.601),(.621,-.621),(.434,-.633),(.254,-.658)]
for j in range(4):
    bone('Tail'+str(j),'Tail'+str(j-1) if j else 'Pelvis',(0,*tail[j]),(0,*tail[j+1]))
legs={'F':[(.75,.35),(.53,.248),(.316,.365),(.075,.33),(.023,.398)],
      'H':[(.75,-.36),(.53,-.227),(.316,-.404),(.075,-.369),(.023,-.3)]}
links=['Upper','Lower','Cannon','Hoof']
for s,k in sides:
    bone('Ear'+k,'Head',(s*.122,1.069,.732),(s*.36,1.102,.683))
    for f,pts in legs.items():
        parent='Chest' if f=='F' else 'Pelvis'
        for i,n in enumerate(links):
            bone(f+k+n,parent,(s*.151,*pts[i]),(s*.151,*pts[i+1]))
            parent=f+k+n
bpy.ops.object.mode_set(mode='OBJECT')
rest={b.name:b.matrix_local.to_quaternion() for b in arm.bones}

def material(lamb):
    mat=bpy.data.materials.new('Fleece' if lamb else 'Pied')
    mat.use_nodes=True
    nt=mat.node_tree
    bs=nt.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.94 if lamb else .79
    attr=nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Coat'
    attr.location=(-450,270)
    nt.links.new(attr.outputs[0],bs.inputs['Base Color'])
    # Periodic curls and short guard hairs baked into a tangent normal tile.
    size=192
    img=bpy.data.images.new(mat.name+'Nap',width=size,height=size,alpha=False)
    img.colorspace_settings.name='Non-Color'
    h=np.random.default_rng(31).normal(size=(size,size))
    for i in range(5 if lamb else 3):
        h=(h*2+np.roll(h,1,0)+np.roll(h,-1,0)+(np.roll(h,1,1)+np.roll(h,-1,1) if lamb else 0))/4
    p=np.stack([h-np.roll(h,1,j) for j in (1,0)],axis=-1)
    p*= (.176 if lamb else .105)/np.std(p)
    normal=np.dstack((p,np.ones_like(h)))
    normal/=np.linalg.norm(normal,axis=2,keepdims=True)
    img.pixels.foreach_set(np.dstack((.5+.5*normal,np.ones_like(h))).astype('f').ravel())
    img.pack()
    tex=nt.nodes.new('ShaderNodeTexImage')
    tex.image=img
    tex.location=(-840,-20)
    node=nt.nodes.new('ShaderNodeNormalMap')
    node.location=(-455,-40)
    nt.links.new(tex.outputs[0],node.inputs['Color'])
    nt.links.new(node.outputs[0],bs.inputs['Normal'])
    return mat

for lamb in [False,True]:
    skin=body(lamb)
    detail(skin,lamb)
    ob=skin.mesh('Lamb' if lamb else 'Calf')
    geo=ob.data
    coat=geo.color_attributes.new(name='Coat',type='BYTE_COLOR',domain='POINT')
    for i,c in enumerate(skin.colors): coat.data[i].color=(*c,1)
    geo.color_attributes.active_color=coat
    uv=geo.uv_layers.new(name='Nap')
    for p in geo.polygons:
        p.use_smooth=True
        for i in p.loop_indices:
            x,y,z=skin.points[geo.loops[i].vertex_index]
            uv.data[i].uv=((z+.48*x)*3.6,(y+.29*x)*3.6)
    geo.materials.append(material(lamb))
    groups={n:ob.vertex_groups.new(name=n) for n in rest}
    for i,w in enumerate(skin.groups):
        if isinstance(w,str): w={w:1}
        for n,value in w.items():
            if value>.0001: groups[n].add([i],value,'REPLACE')
    ob.parent=rig
    ob.modifiers.new('Skin','ARMATURE').object=rig
    ob.select_set(False)

def rot(x=0,y=0,z=0):
    return Quaternion((0,0,1),y) @ Quaternion((1,0,0),x) @ Quaternion((0,-1,0),z)

def solve(pts,f,phase,walking,drop,fold):
    # Prescribe a flat stance and solve the elbow/stifle to the moving carpus/hock.
    lengths=[hypot(b[0]-a[0],b[1]-a[1]) for a,b in zip(pts,pts[1:])]
    angles=[atan2(b[1]-a[1],a[0]-b[0]) for a,b in zip(pts,pts[1:])]
    a,b,c,_=lengths
    swing=clamp((phase-.62)/.38)
    reach=(.31-phase+fade(swing,0,1))*.59*walking
    lift=sin(pi*swing)**2*walking
    ankle=angles[2]+.94*reach-.32*lift
    ankle=ankle*(1-fold)-1.53*f*fold
    y=.075+.093*lift+c*cos(ankle)
    z=(pts[3][1]+reach)*(1-fold)+(.21 if f>0 else -.249)*fold-c*sin(ankle)
    dy,dz=pts[0][0]-drop-y,z-pts[0][1]
    d=min(a+b-.00001,hypot(dy,dz))
    upper=atan2(dz,dy)-f*acos(min(1,(d*d+a*a-b*b)/(2*a*d)))
    lower=atan2(dz,dy)+f*acos(min(1,(d*d+b*b-a*a)/(2*b*d)))
    cumulative=[angles[0]-upper,angles[1]-lower,angles[2]-ankle,.37*lift*(1-swing)]
    return [rot(v-(cumulative[j-1] if j else 0)) for j,v in enumerate(cumulative)]

def pose(name,u):
    t=tau*u
    walk=float(name=='Walk')
    bite=float(name=='Graze')
    look=float(name=='Look')
    fold=fade(u,.04,.95) if name=='LieDown' else float(name=='Rest')
    drop=.377*fold+walk*(.014+.009*cos(2*t))+.008*bite
    chew=.5-.5*cos((4 if bite else 2)*t+.41*sin(t))
    dip=1.482*bite-.187*look+.046*sin(t)*(1-bite)+walk*.036*sin(2*t)
    yaw=.18*sin(t)*(1-walk)+.34*look*sin(t)
    q={'Pelvis':rot(),'Spine':rot(0,0,.012*sin(t)),'Chest':rot(0,0,-.012*sin(t)),
       'Neck':rot(dip,.41*yaw),'Head':rot(-.733*bite+.092*look+.022*chew,.59*yaw,.046*sin(t)),
       'Jaw':rot((.028+.093*bite+.038*fold)*chew,.023*sin(4*t))}
    for j in range(4):
        beat=sin(2*t-.6*j)*fade(cos(t),-.53,.94)
        q['Tail'+str(j)]=rot(.11*abs(beat)+fold*.32,0,(.41-.052*j)*beat+(.94 if j==0 else 0)*fold)
    for s,k in sides:
        flick=fade(cos(t+s*1.5),.928,1)*sin(11*t)
        q['Ear'+k]=rot(.06*sin(t+s),s*(.12*sin(t)+.18*look),s*(.23*flick+.049*cos(t+s)))
        for key,pts in legs.items():
            phase=(u-(.5 if s==1 else 0)-(.21 if key=='F' else 0))%1
            for n,r in zip(links,solve(pts,1 if key=='F' else -1,phase,walk,drop,fold)):
                q[key+k+n]=r
    return vec(0,-drop,0),q

rig.animation_data_create()
for name,length in [('Walk',32),('Graze',94),('Look',102),('Idle',126),('LieDown',56),('Rest',142)]:
    action=bpy.data.actions.new(name)
    action.use_fake_user=True
    rig.animation_data.action=action
    prev={}
    for frame in range(0,length+1,2):
        translation,angles=pose(name,frame/length)
        root=rig.pose.bones['Pelvis']
        root.location=rest['Pelvis'].inverted()@translation
        root.keyframe_insert('location',frame=frame)
        for n,rotation in angles.items():
            b=rig.pose.bones[n]
            q=rest[n].inverted() @ rotation @ rest[n]
            if n in prev and q.dot(prev[n])<0: q.negate()
            prev[n]=q
            b.rotation_quaternion=q
            b.keyframe_insert('rotation_quaternion',frame=frame,group=n)

rig.animation_data.action=bpy.data.actions['Idle']
scene.frame_start,scene.frame_end=0,126
scene.frame_set(0)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'src/actors/assets/herd.glb'),export_format='GLB',
    export_animation_mode='ACTIONS',export_frame_range=False,export_frame_step=2,
    export_optimize_animation_size=True,export_optimize_animation_keep_anim_armature=True,
    export_vertex_color='ACTIVE',export_skins=True,export_yup=True,export_texcoords=True)
# Two species on one action set. Separate their rigs for side-by-side editing.
second=rig.copy()
scene.collection.objects.link(second)
second.name='LambRig'
sheep=bpy.data.objects['Lamb']
sheep.parent=second
sheep.modifiers['Skin'].object=second
second.location.x=1.04
second.scale=(.71,)*3
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_location=(.45,0,.55)
            area.spaces.active.region_3d.view_distance=2.8
            area.spaces.active.shading.color_type='VERTEX'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'herd.blend'),compress=True)
