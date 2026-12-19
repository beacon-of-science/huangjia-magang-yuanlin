"""blender -b -t 4 --factory-startup --python-exit-code 1 -P tools/blender/animals/feline.py"""
import sys
from pathlib import Path
from math import pi,sin,cos,exp,sqrt
from random import Random
import bpy
from mathutils import Vector,Quaternion
ROOT=Path(__file__).resolve().parents[3]
OUT=ROOT/'art/animals/blender'
OUT.mkdir(parents=True,exist_ok=True)
sys.path.insert(0,str(Path(__file__).resolve().parent))
import feline_motion as motion
from feline_coat import pigment,attributes,material,pack_maps,ease
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.render.fps=60
scene.unit_settings.system='METRIC'
rand=Random(228)
tau=2*pi
sides=[(-1,'L'),(1,'R')]

# Millimetres, +Z towards the nose, +Y up. Export in metres.
def xyz(x,y,z): return Vector((x,-z,y))*.001

def mesh(name):
    data=bpy.data.meshes.new(name)
    data.from_pydata([xyz(*p) for p in verts],[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    return obj

verts,faces,weights,colors=[],[],[],[]
def bridge(n):
    start=len(verts)-2*n
    for i in range(n):
        a,b=start+i,start+(i+1)%n
        faces.append((a,b,b+n,a+n))

def contour(rings,along=False,shape=None,n=40):
    start=len(verts)
    for index,(h,w,d,mid,x) in enumerate(rings):
        for i in range(n):
            a=tau*i/n
            p=(x+w*cos(a),mid+d*sin(a),h) if along else (x+w*cos(a),h,mid+d*sin(a))
            verts.append(shape(*p) if shape else p)
        if index: bridge(n)
    faces.extend([tuple(range(start+n-1,start-1,-1)),tuple(range(len(verts)-n,len(verts)))])
    if not along:
        for j in range(-2-n*(len(rings)-1),0): faces[j]=faces[j][::-1]

def torso(x,y,z):
    y+=4*exp(-((x/22)**2))*ease(y,270,327)
    return x*(1-.11*ease(y,223,305)),y,z

contour([(-235,5,10,238,0),(-228,36,47,235,0),(-209,62,76,228,0),
         (-171,77,96,223,0),(-126,80,99,222,0),(-75,77,89,222,0),
         (-27,77,94,213,0),(20,82,99,208,0),(73,88,105,207,0),
         (122,84,102,218,0),(161,73,97,229,0),(188,62,88,238,0),
         (211,46,73,248,0),(223,22,42,254,0),(226,2,8,260,0)],True,torso)
contour([(165,28,36,154,0),(200,60,65,163,0),(248,71,79,172,0),
         (287,64,74,192,0),(318,59,68,208,0),(355,47,52,224,0),(377,14,20,230,0)])

def muzzle(x,y,z):
    u=abs(x)
    def brush(a,b,c,d): return exp(-((u-a)/b)**2-((y-c)/d)**2)
    dz=(10*brush(0,12,332,23)-7*brush(32,19,349,14)+5*brush(32,23,368,11)
        +12*brush(16,14,309,12)-3*brush(0,4,310,12)+3*brush(54,18,326,16))
    return x,y,z+dz*ease(z,260,298)

contour([(275,9,17,273,0),(281,27,26,269,0),(288,40,46,259,0),
         (296,55,61,250,0),(306,69,67,247,0),(319,78,67,243,0),
         (331,80,65,238,0),(343,76,66,235,0),(356,72,66,232,0),
         (369,67,62,229,0),(380,58,55,226,0),(390,44,45,224,0),
         (398,29,32,224,0),(402,11,15,224,0),(403,1,2,224,0)],shape=muzzle,n=96)
for s,k in sides:
    def pinna(x,y,z):
        return x,y,z-(abs(x)-55)*.22-14*exp(-((abs(x)-55-(y-380)*.31)/17)**2)*ease(z,211,232)
    contour([(353,29,22,209,s*46),(379,34,23,212,s*52),(394,28,18,211,s*58),
             (417,18,12,210,s*66),(440,7,7,210,s*73),(449,2,3,209,s*77)],shape=pinna)
    contour([(13,14,18,159,s*52),(38,18,19,151,s*52),(54,16,18,146,s*52),
             (81,17,21,139,s*53),(115,22,26,124,s*54),(142,26,30,114,s*56),
             (169,30,38,123,s*56),(201,36,46,142,s*55),(242,37,49,143,s*52),
             (284,29,38,126,s*50),(308,14,20,114,s*43),(315,3,4,105,s*40)])
    contour([(12,14,16,-148,s*54),(32,18,18,-153,s*54),(66,16,18,-175,s*55),
             (90,19,22,-186,s*57),(109,22,24,-168,s*58),(132,29,36,-135,s*59),
             (151,35,49,-115,s*60),(182,42,63,-127,s*58),(219,43,71,-145,s*52),
             (249,37,65,-151,s*51),(288,30,49,-153,s*45),(307,15,20,-151,s*38)])
    for x,z in [(52,157),(54,-148)]:
        contour([(1,16,19,z+5,s*x),(6,25,31,z+6,s*x),(17,26,34,z+7,s*x),
                 (26,22,27,z+5,s*x),(34,16,19,z,s*x),(41,9,9,z-3,s*x)],n=24)
        for j in [-1.5,-.5,.5,1.5]:
            mid=z+35-abs(j)*5
            contour([(1,6,7,mid,s*x+j*12),(8,8,15,mid,s*x+j*12),
                     (18,8,16,mid,s*x+j*12),(26-2*abs(j),3,8,mid-3,s*x+j*12)],n=12)
contour([(-581,2,2,267,0),(-577,9,9,267,0),(-565,14,14,267,0),
         (-514,16,16,267,0),(-410,18,18,267,0),(-292,22,22,267,0),
         (-239,25,26,267,0),(-184,28,31,267,0)],True)
coat=mesh('Mantle')
coat.select_set(True)
coat.data.remesh_voxel_size=.0023
bpy.ops.object.voxel_remesh()
smooth=coat.modifiers.new('Relax fascia','SMOOTH')
smooth.factor=.69
smooth.iterations=7
bpy.ops.object.modifier_apply(modifier=smooth.name)
reduce=coat.modifiers.new('Preserve silhouette','DECIMATE')
reduce.ratio=23800/sum(len(p.vertices)-2 for p in coat.data.polygons)
reduce.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier=reduce.name)
data=coat.data
print('Mantle',len(data.vertices),len(data.polygons),flush=True)

positions=[(1000*v.co.x,1000*v.co.z,-1000*v.co.y) for v in data.vertices]
attributes(coat,[pigment(p) for p in positions])
uv=data.uv_layers.new(name='Grain')
for poly in data.polygons:
    nx,nz,ny=map(abs,poly.normal)
    for i in poly.loop_indices:
        x,y,z=positions[data.loops[i].vertex_index]
        if z < -230: u,v=(x if ny>nx else y),z
        elif y < 164 or y > 306: u,v=(x if nz>nx else z),y
        elif nz>max(nx,ny): u,v=x,y
        else: u,v=(x if ny>nx else y),z+.16*y
        uv.data[i].uv=(u/254,v/254)
fur=material(coat,'GuardHair',.86)
verts,faces=[],[]
def point(p,bone,color):
    verts.append(p)
    weights.append(bone)
    colors.append([tuple(((a>>i)&255)/255 for i in (16,8,0))+(1,) for a in ([color]*8 if isinstance(color,int) else color)])

def stroke(path,bone,color,n=5):
    for j,(x,y,z,r) in enumerate(path):
        axis=(Vector(path[min(j+1,len(path)-1)][:3])-Vector(path[max(j-1,0)][:3])).normalized()
        a=axis.orthogonal().normalized()
        b=axis.cross(a)
        for i in range(n):
            d=tau*i/n
            point(Vector((x,y,z))+r*(a*cos(d)+b*sin(d)),bone,color)
        if j: bridge(n)

def disc(bone,center,w,h,d,c,n=24,slant=0,tilt=0,flat=False):
    x,y,z=center
    start=len(verts)
    for j in range(6):
        r=1-j*.195
        for i in range(n):
            a=tau*i/n
            dx=w*r*cos(a)
            dy=h*r*sin(a)*(1-.25*abs(cos(a)))+slant*dx
            dz=d*sqrt(1-r*r)+tilt*dx
            p=(x+dx,y+dy,z+dz) if not flat else (x+dx,y-dz,z+dy)
            point(p,bone,c(j,i) if callable(c) else c)
        if j: bridge(n)
    faces.append(tuple(range(start+5*n,start+6*n)))

iris=[0x87c59a,0xe5b457,0x75c4dc,0xb5c86d,0xbbbe63,0x7eafe4,0xe1a14c,0x7dc4b8]
for s,k in sides:
    ex=31*s
    eye='Eye'+k
    def shade(j,i):
        t=(.54 if j==0 else .9+rand.uniform(-.13,.13)-.18*sin(i*tau/40))
        return [sum(min(255,int(t*((a>>p)&255)))<<p for p in [0,8,16]) for a in iris]
    disc(eye,(ex,347,289),17.3,13.6,7,0x261f21,40,.16*s,-.41*s)
    disc(eye,(ex,347,290),16,12.9,8.4,shade,40,.16*s,-.41*s)
    disc('Pupil'+k,(ex,347,297),6.4,10.1,2.4,0x0b1016,28,0,-.41*s)
    disc(eye,(ex-4,352,300+1.6*s),2.4,2,.7,0xfffffa,12)
    disc(eye,(ex+6,344,298-2*s),1,1,.5,0xe7ffef,10)
    stroke([(s*12,342,300,.6),(s*19,354,297,.8),(s*28,360,293,.85),
            (s*38,361,289,.78),(s*51,352,281,.2)],eye,0x503a2b)
    stroke([(s*13,345,300,.2),(s*23,342,298,1.2),(s*35,344,294,1.5),
            (s*49,351,284,.3)],'Lid'+k,0x291d1c)
    stroke([(0,307,322,.69),(s*5,302,321,.63),(s*14,299,320,.72),
            (s*22,300,318,.52),(s*29,305,313,.12)],'Head',0x482d2d)
    for i in range(7):
        h=308+i%4*3
        u=21+3*i
        span=rand.uniform(74,109)
        def hair(t):
            return (s*(u+t*span), h+(i-2)*5*t-16*t*t,315-i+46*t-39*t*t,.39-.34*t)
        stroke([hair(j/8) for j in range(9)],'Head',0xe8dac7,4)
    for i in range(4):
        stroke([(s*(18+5*i),369,293-2*i,.35),(s*(25+8*i),391,305-4*i,.17),
                (s*(35+11*i),403-i*3,306-5*i,.04)],'Head',0xefe3d5)
    for x,z,key in [(52,157,'Front'),(54,-148,'Rear')]:
        pad='Paw'+key+k
        disc(pad,(s*x,2,z+4),14,12,2,0x985e60,12,flat=True)
        for j in [-1.5,-.5,.5,1.5]:
            disc(pad,(s*x+j*12,1.8,z+34-abs(j)*5),4.7,6,1.8,0xbf7f7a,10,flat=True)

for y,w,mid in [(314,2,325),(318,7,324),(323,11,322),(326,9,321),(327,4,321)]:
    for i in range(16):
        a=-tau*i/16
        point((cos(a)*w,y,mid+4*sin(a)),'Head',0xcf8079 if y>=318 else 0x783b42)
    if y>314: bridge(16)
for s,k in sides: disc('Head',(5*s,320,327),2.5,1.2,.7,0x522f30,12,s*.3)
stroke([(0,315,325,1),(0,307,322,.74)],'Head',0x6c4142)
disc('Jaw',(0,300,304),13,4,2,0x792c3b,18)
disc('Jaw',(0,298,306),9,2,2,0xe88589,14)
# Thin tapered silhouette cards share pigment and skin influences at the roots.
for i,(x,y,z) in enumerate(positions):
    nx,minus_z,ny=data.vertices[i].normal
    normal=Vector((nx,ny,-minus_z))
    if y>374 and z<234 and abs(x)>49: flow=(x*.008,1,-.18)
    elif y>298 and z>188 and abs(x)>64: flow=(x*.006,-.36,-1)
    elif 151<y<276 and z>187: flow=(x*.002,-1,.24)
    elif z< -236: flow=(0,0,-1)
    else: continue
    if rand.random()>.47: continue
    tangent=Vector(flow).normalized()
    width=normal.cross(tangent).normalized()*rand.uniform(.44,1.16)
    root=Vector((x,y,z))-normal*1.2
    tip=root+tangent*rand.uniform(4,9)+normal*rand.uniform(2.4,4.3)
    start=len(verts)
    for pt in [root-width,root+width,tip]:
        verts.append(pt);weights.append(i);colors.append(pigment((x,y,z)))
    faces.append((start,start+1,start+2))
details=mesh('Vibrissae')
assert not details.data.validate() and not coat.data.validate()
attributes(details,colors)
material(details,'Cornea',.29).use_backface_culling=False

def coat_weights(p):
    x,y,z=p
    k='L' if x<0 else 'R'
    w={}
    def paint(b,t):
        if t<=0: return
        for key in w: w[key]*=1-t
        w[b]=t
    paint('Pelvis',1)
    paint('Lumbar',ease(z,-155,-55))
    paint('Thorax',ease(z,-49,40))
    paint('Chest',ease(z,48,126))
    paint('Neck',ease(z+.61*(y-258),147,191))
    paint('Head',ease(y+.3*(z-222),290,334))
    paint('Head',ease(z,241,277))
    paint('Jaw',ease(z,265,300)*ease(y,305,293))
    paint('Ear'+k,ease(y,365,405)*ease(abs(x),29,49))
    if z<-193:
        t=(-z-213)/36-.5
        for j in range(10): paint('Tail%02d'%j,ease(t,j-1,j)*ease(y,202,241))
    if y<307 and z>-225:
        front=z>0
        limb='Front' if front else 'Rear'
        ratio=ease(abs(x),16,66)*ease(y,301,189)*ease(abs(z),42,104)
        ratio=max(ratio,ease(y,164,105)*ease(abs(z),50,95)*ease(abs(x),10,34))
        if front: paint('Scapula'+k,ratio)
        paint('Upper'+limb+k,ratio*ease(y,245,184))
        paint('Lower'+limb+k,ratio*ease(y,172,114))
        if not front: paint('Hock'+k,ratio*ease(y,113,69))
        paint('Paw'+limb+k,ease(y,50,19))
    return w

rig=motion.armature(scene,xyz)
def bind(obj,groups):
    layers={b.name:obj.vertex_groups.new(name=b.name) for b in rig.data.bones}
    for i,entry in enumerate(groups):
        if isinstance(entry,str): entry={entry:1}
        ranked=sorted(entry.items(),key=lambda x:-x[1])[:4]
        total=sum(v for b,v in ranked)
        for key,v in ranked:
            if v>.00001: layers[key].add([i],v/total,'REPLACE')
    obj.parent=rig
    obj.modifiers.new('Skin','ARMATURE').object=rig

# Diffuse influences over mesh edges, never across the gap between limbs.
raw=list(map(coat_weights,positions))
adj=[[] for p in positions]
for e in data.edges:
    i,j=e.vertices
    adj[i].append(j); adj[j].append(i)
for _ in range(4):
    relaxed=[]
    for i,row in enumerate(raw):
        total={k:v*.52 for k,v in row.items()}
        for j in adj[i]:
            for k,v in raw[j].items(): total[k]=total.get(k,0)+v*.48/len(adj[i])
        relaxed.append({k:v for k,v in total.items() if v>.00001})
    raw=relaxed
bind(coat,raw)
bind(details,(raw[w] if isinstance(w,int) else w for w in weights))
motion.animate(scene,rig,xyz)
bpy.ops.export_scene.gltf(filepath=str(ROOT/'src/actors/assets/felines.glb'),export_format='GLB',
    export_animation_mode='ACTIONS',export_frame_range=False,export_frame_step=1,
    export_optimize_animation_size=True,export_optimize_animation_keep_anim_armature=False,
    export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_skins=True,
    export_yup=True,export_texcoords=True,export_force_sampling=True)
pack_maps(fur,ROOT/'src/actors/assets/textiles')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.region_3d.view_location=(0,0,.21)
            view.region_3d.view_distance=1.24
            view.region_3d.view_rotation=Quaternion((1,0,0),1.33) @ Quaternion((0,0,1),.45)
            view.shading.color_type='VERTEX'
            view.overlay.show_overlays=False
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'felines.blend'),compress=True)
