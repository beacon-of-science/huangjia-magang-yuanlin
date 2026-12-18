"""Fit the HM08 anatomy to the campus rig in metres. Model faces point to -Z."""
import bpy, math, random
from math import sin,cos,pi,exp,sqrt,atan2
from mathutils import Vector
import numpy as np
import anatomy as hm

def finish(m,name,kind,coords=None):
    o=m.finish(name)
    mat=bpy.data.materials.get(kind)
    if not mat:
        mat=o.data.materials[0].copy();mat.name=kind
        shader=mat.node_tree.nodes['Principled BSDF']
        shader.inputs['Roughness'].default_value={'Cornea':.19,'Skin':.62,'HairFiber':.48,'Metal':.31,'Rubber':.85}.get(kind,.81)
        if kind=='Metal':shader.inputs['Metallic'].default_value=.72
        mat.use_backface_culling=False
    o.data.materials[0]=mat
    layer=o.data.uv_layers.new()
    if coords is None:coords=[(x*4-y*2,z*4+y) for x,y,z in m.v]
    for loop in o.data.loops:layer.data[loop.index].uv=coords[loop.vertex_index]
    return o

def strip(m,n,k,fn,tex=None,flip=False):
    for j in range(k+1):
        for i in range(n+1):
            m.point(*fn(i/n,j/k))
            if tex is not None:tex.append((i/n,j/k))
            if i*j:
                b=len(m.v)-1
                face=(b-n-2,b-n-1,b,b-1)
                m.tris.append(face[::-1] if flip else face)

def anatomy(g,sex,arms_only=False):
    f=sex=='F';v=hm.human('female' if f else 'male')
    eye=hm.center(v,'eye');unit=.114 if f else .104
    if arms_only:return arm_mesh(g,sex,v,unit)
    ey=.091 if f else .092
    def pt(p):return (p[0]*unit,1.617+(p[1]-eye[1])*unit,-ey-(p[2]-eye[2])*unit)
    m=g['Surface']();c=g['rgb'];xyz=g['xyz'];ease=g['ease'];w=g['blend']
    ids={};uv=[];sources=[]
    for group in ['body']:
        for face in hm.groups[group]:
            if any(v[i,1]<eye[1]-1.94 or abs(v[i,0])>1.02 for i,_ in face):continue
            order=[]
            for i,t in face:
                if (i,t) not in ids:
                    ids[i,t]=len(m.v);uv.append(hm.uv[t]);sources.append(i)
                    x,y,z=pt(v[i]);u=abs(x);h=y-1.617
                    neck=1-ease(y,1.473,1.524)
                    r=math.hypot(x,z+.011)
                    if neck and r>.042:
                        shrink=1-neck*(1-.042/r);x*=shrink;z=(z+.011)*shrink-.011
                    y-=.052*(1-ease(y,1.431,1.47))
                    shade=.95+.05*ease(-z,.042,.102)
                    cheeks=exp(-((u-.045)/.023)**2-((h+.026)/.02)**2)*ease(-z,.04,.1)
                    lip=exp(-((h+(.071 if f else .074))/.009)**2-(u/.024)**4)*ease(-z,.095,.112)
                    socket=exp(-((h+.002)/.011)**2-((u-.032)/.018)**2)*ease(-z,.06,.105)
                    col=np.array(c(0xf4c1a5 if f else 0xeab291))*shade
                    col=col*(1-np.array([.04,.24,.19])*cheeks-.27*socket)
                    col=col*(1-lip)+np.array(c(0xad4b51 if f else 0xac5653))*lip
                    if -.081<h<-.059 and u<.016 and -.105<z<-.066:col=c(0x712f29)
                    scalp=ease(h,.026,.08)
                    x*=1-.13*scalp;z=(z+.009)*(1-.105*scalp)-.009
                    if -.085<h<-.062 and u<.026 and z<-.103:y+=.0016*math.tanh((-h-.071)*450)*exp(-(u/.021)**4)
                    if abs(h)<.0048 and h>.002 and abs(u-.031)<.012 and z<-.106:col=col*.31
                    m.point((x,y,z),col,w('Neck','Skull',ease(y,1.47,1.524)))
                order.append(ids[i,t])
            m.tris.append(order[::-1])
    head=finish(m,'Face'+sex,'Skin',uv)
    head.shape_key_add(name='Basis')
    pair=lambda prefix,suffix:sum(hm.target(prefix+'-'+s+'-'+suffix) for s in ('left','right'))
    blink=pair('eye','closure');openeye=pair('eye','opened-up');brow=pair('eyebrows','up')
    mouth=hm.target('mouth-open');smile=hm.target('mouth-corner-puller');talk=hm.target('mouth-parling')
    for name,data in dict(Blink=blink,Smile=smile*.75,Open=mouth,Talk=talk+.22*mouth,Brow=brow,Squint=pair('eye','slit'),
                          Down=.24*blink,Yawn=mouth+.45*blink,Startle=.72*openeye+.6*brow+.3*mouth,Pant=.29*mouth+.12*talk).items():
        key=head.shape_key_add(name=name,from_mix=False)
        for j,delta in enumerate(data[sources]*unit):
            if delta.any():key.data[j].co+=xyz(delta[0],delta[1],-delta[2])
    eyes=g['Surface']();brows=g['Surface']()
    for s in [-1,1]:
        ex=eye[0]*unit*s
        def iris(u,t):
            a=u*2*pi;r=t*.0168
            dx=r*cos(a);dy=r*sin(a)
            color=0xede5db if r>.0062 else 0x231a18 if r>.0055 else 0x080709 if r<.0028 else 0x54362a if dy<0 else 0x351f19
            if (dx+.002)**2+(dy-.002)**2<.00098**2:color=0xffffff
            return (ex+dx,1.6165+dy,-ey+.0015-sqrt(max(0,.0169**2-r*r))+.26*s*dx-.13*dy),c(color),'Skull'
        strip(eyes,52,26,iris)
        def brow(u,t):
            x=.013+.044*u;y=1.632+.005*sin(2.82*u)-.003*u+(t-.5)*(.005 if f else .0065)*sin(.05+3.08*u)**.55
            row=v[(abs(abs(v[:,0])*unit-x)<.005)&(abs((v[:,1]-eye[1])*unit+1.617-y)<.006)&(v[:,2]>eye[2])]
            z=-ey-(.025 if not f else .023)+.014*(x/.055)**2.6
            return (s*x,y,z-.0013),c(0x442b25 if t<.7 else 0x583c32),'Skull'
        strip(brows,28,3,brow)
    finish(eyes,'Gaze'+sex,'Cornea');ob=finish(brows,'Brow'+sex,'HairFiber')
    ob.shape_key_add(name='Basis')
    for key,factor in [('Brow',1),('Startle',.6)]:
        sk=ob.shape_key_add(name=key,from_mix=False)
        for p in sk.data:p.co.z+=.004*factor
    arm_mesh(g,sex,v,unit)

def arm_mesh(g,sex,v,unit):
    f=sex=='F';c=g['rgb'];ease=g['ease'];w=g['blend']
    # Transport each cross section in a frame aligned to the scanned arm axis.
    arm=g['Surface']();ids={};uv=[]
    a,b,d=[hm.center(v,n) for n in ('shoulder','elbow','hand')]
    tip=hm.center(v,'finger-3-4');joints=[a,b,d,tip]
    bases=[]
    for j,(start,end) in enumerate(zip(joints,joints[1:])):
        axis=end-start;axis/=np.linalg.norm(axis)
        normal=np.cross(axis,[0,0,-1]);normal/=np.linalg.norm(normal)
        bases.append((normal,np.cross(axis,normal)))
    for face in hm.groups['body']:
        if any(abs(v[i,0])<b[0]-.81 or v[i,1]>b[1]+1.64 for i,_ in face):continue
        order=[]
        for i,t in face:
            if (i,t) not in ids:
                ids[i,t]=len(arm.v);uv.append(hm.uv[t]);p=v[i].copy();s=1 if p[0]>0 else -1;p[0]*=s;k='R' if s>0 else 'L'
                def project(j):
                    start,end=joints[j:j+2];axis=end-start;u=np.dot(p-start,axis)/np.dot(axis,axis)
                    delta=p-start-u*axis;n,r=bases[j]
                    return np.array([.206+unit*np.dot(n,delta),[1.397,1.09,.814][j]-[.307,.276,.178][j]*u,-unit*np.dot(r,delta)])
                pos=project(0);q=project(1);frac=ease(1.09-(pos[1]+q[1])*.5,-.065,.065);pos+=(q-pos)*frac
                hand=project(2);frac=ease(.814-(pos[1]+hand[1])*.5,-.036,.036);pos+=(hand-pos)*frac
                x,y,z=pos
                if y<.764:
                    z*=1-.27*ease(.764-y,0,.086);x-=.013*ease(.764-y,0,.086)
                if y>.86:weight=w(k+'Forearm',k+'Arm',ease(y,1.04,1.145))
                else:
                    digit=max(0,min(3,round(z/.019+1.5))) if x>.182 or y<.70 else 4
                    weight=w(k+'Palm',k+'Forearm',ease(y,.78,.84)) if y>.752 else w(k+'Palm',k+'Digit'+str(digit),ease(.752-y,0,.061))
                arm.point((x*s,y,z),c(0xf1bfa4 if f else 0xe6ae8d),weight)
            order.append(ids[i,t])
        arm.tris.append(order[::-1])
    finish(arm,'Arms'+sex,'Skin',uv)

def hair(g,index):
    m=g['Surface']();uv=[];rng=random.Random(index+63)
    c=g['rgb'];ease=g['ease'];w=g['blend']
    sweep,volume,bang,length,pony=[(.45,.016,.022,0,0),(-.54,.024,.009,0,0),(0,.006,0,0,0),(.18,.021,.034,0,0),(-.15,.032,0,.027,0),(.64,.014,.017,.045,0),
        (-.22,.011,.007,.03,.21),(.1,.013,.03,.132,0),(.42,.017,0,.265,0),(-.5,.014,.015,.165,0),(.2,.019,.006,.05,.085),(-.09,.012,.025,.232,0)][index]
    short=index<6
    for i in range(105):
        a0=i*2*pi/105;offset=rng.uniform(-.004,.004);width=rng.uniform(.054,.092);tuft=rng.uniform(.001,.008)
        hue=c(rng.choice([0x211a1c,0x251d20,0x302323,0x392828,0x251c1b]))
        def lock(u,t):
            a=a0+sweep*(1-t)**1.35+(u-.5)*width*2.24*(1-.95*ease(t,.81,1))
            front=ease(cos(a0),.12,.93);back=ease(-cos(a0),-.15,.64)
            edge=(1.476+.59*back-front*(.58-bang*10) if short else 1.87+.38*back-front*(.81-bang*10))+offset*27
            edge+=.11*sin(3*a0+sweep*3)+.063*sin(9*a0)
            b=min(1,t*1.16)*edge;r=sin(b);drop=ease(t,.76,1)
            fat=tuft*.64+.0012*sin(pi*u)+.001*sin(6*t+i)
            x=(.082+fat)*sin(a)*r+.011*sweep*cos(b)
            z=-.009-(.115+fat)*cos(a)*r
            y=1.612+(.118+volume*.76+fat)*cos(b)-drop*(.008+length*(1-front))+.007*sin(a*3)*r
            if length>.09:z+=drop*.055*(1-front);x*=1+drop*.14
            return (x,y,z),hue,w('Skull','Hair',ease(1.6-y,0,.14)*.64)
        strip(m,3,14,lock,uv)
    def roots(u,t):
        a=u*2*pi;b=t*((1.35 if short else 1.71)+.63*ease(-cos(a),-.15,.64)-.57*ease(cos(a),.12,.94))
        return (.081*sin(a)*sin(b),1.612+.124*cos(b),-.009-.114*cos(a)*sin(b)),c(0x211b1c),'Skull'
    strip(m,48,18,roots,uv)
    if pony:
        for i in range(32):
            a=i*pi/16
            def tie(u,t):
                b=a+.38*(u-.5)+t*.6;r=.012+.025*sin(pi*t)**.68+.003*sin(i)
                return (r*sin(b)+.014*sin(4*t),1.665-pony*t+.026*cos(b),.072+.128*t+.042*sin(pi*t)+r*cos(b)),c(0x2d2022 if i%3 else 0x412e2b),w('Skull','Hair',ease(t,0,.7))
            strip(m,2,12,tie,uv)
    finish(m,'Hair%02d'%index,'HairFiber',uv)

def assemble(g,sex):
    anatomy(g,sex)
    for i in range(6):hair(g,i+(6 if sex=='F' else 0))
    polo=wardrobe(g,sex)
    for level in range(2):
        copies=[]
        bpy.ops.object.select_all(action='DESELECT')
        for base in ['Student','Arms','Jeans','Sneakers','Soles','Satchel','Badge','Gaze']+(['Face','Brow'] if level else []):
            src=bpy.data.objects[base+sex]
            o=src.copy();o.data=src.data.copy();g['scene'].collection.objects.link(o)
            if o.data.shape_keys:o.shape_key_clear()
            o.data.materials.clear();o.data.materials.append(bpy.data.materials['Pique'])
            bpy.context.view_layer.objects.active=o
            mod=o.modifiers.new('Retain silhouettes','DECIMATE')
            mod.ratio=({'Gaze':.12,'Face':.20,'Arms':.22,'Jeans':.18,'Student':.23}.get(base,.43) if level else {'Gaze':.3,'Arms':.58,'Jeans':.46,'Student':.54}.get(base,.9))
            o.modifiers.move(len(o.modifiers)-1,0)
            bpy.ops.object.modifier_apply(modifier=mod.name)
            copies.append(o)
        for o in copies:o.select_set(True)
        bpy.context.view_layer.objects.active=copies[0];bpy.ops.object.join()
        obj=copies[0];obj.name=obj.data.name='CampusLOD'+str(level)+sex
    variants(g,sex)
    return polo

def variants(g,sex):
    c,S,w,ease=g['rgb'],g['Surface'],g['blend'],g['ease']
    f=sex=='F';ivory=c(0xfffbef);teal=c(0x185852);width=.94 if f else 1
    # A low folded hood and two-piece coat are layered over the campus polo.
    for index in (1,2,3,4,5):
        m=S();long=index in (2,3,5);coat=index==5;sport=index==4;hood=index==3
        color=c(0xf5f8ff) if coat or index==2 else ivory
        low=.693 if coat else .887 if hood else .902
        def torso(u,t):
            a=pi*2*u-pi*.5
            r=np.interp(t,[0,.24,.48,.8,.9,1],[.22 if coat else .196,.2,.192,.205,.202,.076])*width
            d=np.interp(t,[0,.37,.77,.91,1],[.153,.144,.158,.134,.076])
            if coat:
                r+=.069*(1-ease(t,.26,.51));d+=.071*(1-ease(t,.25,.51))
            fold=.003*sin(12*a+4*t)+.003*cos(4*a+58*t)*exp(-((t-.16)/.17)**2)
            h=low+(1.44-low)*t-.025*max(0,-sin(a))**4*t**8
            b=w('Hem','Spine',ease(h,.967,1.09)) if h<1.12 else w('Spine','Chest',ease(h,1.12,1.31))
            col=teal if sport and (.61<t<.68 or .7<t<.75) or hood and t<.044 else color
            return ((r+fold)*cos(a),h,(d+fold)*sin(a)-.005),col,b
        strip(m,36,26,torso,flip=True)
        for s,k in g['SIDES']:
            sleeves=[]
            for i in range(20):
                t=i/19;h=(.841 if long else 1.174)*(1-t)+1.416*t
                r=.047+.022*ease(h,.86,1.17)+.008*sin(t*pi)-.042*t**12
                b=w(k+'Arm',k+'Clavicle',ease(h,1.34,1.42)) if h>1.18 else w(k+'Forearm',k+'Arm',ease(h,1.028,1.155))
                sleeves.append((s*(.206-.032*t**6),h,0,r,r+.009,b))
            m.rings(sleeves,color,20,.031)
            if coat or index==2:
                def lapel(u,t):
                    return (s*(.014+.067*t+.042*u*(1-t)),1.23+.195*t-.054*u,-.169+.069*t**4),c(0xdbe5e8),'Chest'
                strip(m,4,12,lapel)
            if hood:m.piping((s*.047,1.39,-.14),(s*.051,1.209,-.172),.0024,teal,'Chest')
        if hood:
            m.rings([(0,h,z,r,d,'Chest') for h,z,r,d in [(1.266,.146,.042,.032),(1.34,.149,.133,.075),(1.439,.081,.141,.132),(1.472,.049,.102,.107),(1.444,.05,.092,.101)]],ivory,32,.05)
        if coat or index==2:
            for j in range(6):
                h=1.32-j*.066
                m.piping((0,h,-.165),(0,h,-.173),.0045,teal,'Chest' if h>1.17 else 'Spine')
        finish(m,'Layer'+str(index)+sex,'Pique')
    shorts,skirt,casual=S(),S(),S()
    for s,k in g['SIDES']:
        for garment in (shorts,casual):
            rows=[]
            for i in range(32):
                t=i/31;h=.137+.807*t
                r=np.interp(t,[0,.2,.31,.44,.52,.59,.85,1],[.04,.059,.064,.053,.061,.068,.089,.082])
                if garment==casual:r=max(.069,r+.009)
                b=w(k+'Shin',k+'Thigh',ease(h,.423,.55)) if h<.8 else w(k+'Thigh','Pelvis',ease(h,.82,.95))
                rows.append((s*(.099-.022*ease(t,.76,1)),h,.011*sin(t*pi*2),r,r*1.08,b))
            garment.rings(rows,c(0xe9b193 if not f else 0xefbb9f) if garment==shorts else c(0x6a7473),20,.008 if garment==shorts else .026)
        shorts.rings([(s*x,y,0,r,r*1.05,w(k+'Thigh','Pelvis',ease(y,.83,.954))) for x,y,r in [(.099,.569,.097),(.099,.577,.098),(.098,.632,.096),(.092,.74,.101),(.084,.855,.105),(.076,.937,.091)]],c(0x24465e),24,.028)
    def pleats(u,t):
        a=u*2*pi;fold=(1-t)*.012*cos(24*a);r=.153+.131*(1-t)+fold
        b=w(('R' if cos(a)>0 else 'L')+'Thigh','Pelvis',.5+.5*t)
        return (r*cos(a),.312+.632*t,(r-.052)*sin(a)),c(0x3b505f if t>.03 else 0xb0c9c4),b
    strip(skirt,88,16,pleats,flip=True)
    for o,name,mat in [(shorts,'Shorts','Pique'),(casual,'Casual','Pique'),(skirt,'Pleats','Denim')]:finish(o,name+sex,mat)

def wardrobe(g,sex):
    S,c,w,ease=g['Surface'],g['rgb'],g['blend'],g['ease']
    shirt,pants,pack,shoe,sole,zipper,extra=[S() for _ in range(7)]
    f=sex=='F';width=.94 if f else 1
    ivory=c(0xfffbef);teal=c(0x15665d);navy=c(0x33465b);pale=c(0xe1eef0)
    # Reuse the campus insignia, webbing and fasteners. Fit new fabric panels to the rig.
    parts=g['parts']
    def detail(key,route):
        a=parts[key];mapped={}
        for j in range(0,len(a['triangles']),3):
            ids=a['triangles'][j:j+3];coords=[a['vertices'][3*i:3*i+3] for i in ids]
            mesh=route(*np.mean(coords,axis=0),a['colors'][3*ids[0]:3*ids[0]+3])
            if not mesh:continue
            obj,fn=mesh;order=[]
            for i,p in zip(ids,coords):
                if (obj,i) not in mapped:
                    mapped[obj,i]=len(obj.v);pos,bone=fn(*p)
                    obj.point(pos,a['colors'][3*i:3*i+3],bone)
                order.append(mapped[obj,i])
            obj.tris.append(order)
    def gear(x,y,z,col):
        if y<.08 or y>.53:return
        def place(x,y,z):
            b='Pack' if z>.129 else 'Chest' if y>.28 else w('Spine','Chest',ease(y,.13,.36))
            return (x*width,.896+y,z*1.025),b
        if z>.13 or max(col)<.26 and abs(x)>.094 or abs(x)>.142 and z>-.075 and max(col)<.5:return pack,place
        if -.11<x<-.039 and z<-.12 and .352<y<.42:return extra,place
    detail('shirt',gear)
    def fabric(u,t):
        a=2*pi*u;h=.91+.512*t;front=max(0,-sin(a))
        r=np.interp(t,[0,.02,.04,.13,.39,.69,.85,.93,1],[.18,.188,.186,.18,.157,.185,.192,.175,.067])*width
        d=np.interp(t,[0,.02,.07,.4,.71,.86,.95,1],[.126,.133,.128,.105,.127,.119,.101,.063])
        fold=.0036*sin(8*a+t*3)+.0019*sin(17*a-t*4)+.005*sin(73*t+3*sin(a*4))*exp(-((t-.15)/.13)**2)
        fold*=1-ease(t,.85,1)
        if f:d+=.011*front*exp(-((t-.71)/.145)**2)
        pos=((r+fold)*cos(a),h+.007*sin(3*a)*(1-t)-front**6*.019*t**12,(d+fold)*sin(a)-.006*t)
        bone=w('Hem','Spine',ease(t,.06,.29)) if t<.3 else w('Spine','Chest',ease(t,.32,.66))
        return pos,ivory if t>.018 else pale,bone
    strip(shirt,56,42,fabric,flip=True)
    shirt.rings([(0,h,0,r,d,'Pelvis') for h,r,d in [(.862,.165,.108),(.906,.174,.119),(.935,.159,.102)]],navy,30)
    shirt.rings([(0,y,-.006,r,d,'Chest') for y,r,d in [(1.395,.08,.078),(1.413,.081,.077),(1.437,.065,.065),(1.436,.059,.06)]],teal,36)
    for s,k in g['SIDES']:
        # Folded collar points and shoulder seams.
        def collar(u,t):
            x=.004+.062*u+.018*t;y=1.429-.061*t+.017*u*t
            return (s*x,y,-.078-.034*t+.027*u**2),teal,'Chest'
        strip(shirt,7,6,collar)
        sleeve=[]
        for j in range(22):
            t=j/21;y=1.19+.224*t;r=.06+.008*sin(t*pi)-.035*t**6
            b=w(k+'Arm',k+'Clavicle',ease(t,.69,1))
            sleeve.append((s*(.206-.043*t**3),y,0,r,r+.006,b))
        shirt.rings(sleeve,ivory,30,.029)
        shirt.rings([(s*.206,y,0,r,r+.006,k+'Arm') for y,r in [(1.185,.06),(1.19,.065),(1.197,.066),(1.203,.065)]],teal,30)
        def denim(u,t):
            y=.145+.795*t;a=2*pi*u
            r=np.interp(t,[0,.04,.09,.26,.38,.45,.51,.76,.9,1],[.054,.054,.059,.064,.062,.067,.068,.087,.094,.081])*width
            detail=.002*sin(6*a-7*t)+.002*cos(9*a+t*4)+.004*sin(100*t+2*cos(3*a))*(exp(-((t-.07)/.07)**2)+exp(-((t-.45)/.069)**2))
            x=s*(.099-.024*ease(t,.72,1))+(r+detail)*cos(a)
            z=(r*1.09+detail)*sin(a)+.012*exp(-((t-.26)/.09)**2)-.008*exp(-((t-.44)/.09)**2)
            b=w(k+'Shin',k+'Thigh',ease(y,.421,.551)) if y<.75 else w(k+'Thigh','Pelvis',ease(y,.827,.949))
            return (x,y,z),navy if min(u,1-u)>.012 and t>.021 else c(0x536a7e),b
        strip(pants,36,50,denim,flip=True)
        shoe.rings([(s*.099,y,0,r,r,k+'Shin') for y,r in [(.092,.04),(.123,.046),(.17,.043),(.191,.044)]],pale)
        def footwear(x,y,z,col):
            return (sole if y<-.07 else shoe),lambda x,y,z:((s*.099+x,.102+y,z),w(k+'Ankle',k+'Toe',ease(-z,.104,.165)))
        detail('shoe',footwear)
        for i in range(6):
            z=-.127+i*.014;y=.075+.006*i
            shoe.piping((s*.099-.03,y,z),(s*.099+.03,y+.005,z+.011),.0025,pale,k+'Ankle')
        pack.rings([(s*.133*width,y,.172,r,d,'Pack') for y,r,d in [(1.036,.024,.03),(1.059,.035,.046),(1.129,.033,.041),(1.14,.034,.043)]],c(0x223546),20,.03)
    for i in range(44):
        x=(i-21.5)*.0043*width
        zipper.piping((x,1.148,.271),(x,1.154,.271),.0014,c(0xb3c6bd),'Pack')
    zipper.piping((.074,1.15,.273),(.079,1.103,.28),.002,c(0xead09c),'Pack')
    extra.rings([(.079,y,.28,r,r,'Pack') for y,r in [(1.08,.004),(1.091,.011),(1.101,.006)]],c(0xf39430))
    for obj,name,kind in [(pants,'Jeans','Denim'),(pack,'Satchel','Canvas'),(shoe,'Sneakers','SportMesh'),(sole,'Soles','Rubber'),(zipper,'Zip','Metal'),(extra,'Badge','Polymer')]:finish(obj,name+sex,kind)
    return finish(shirt,'Student'+sex,'Pique')
