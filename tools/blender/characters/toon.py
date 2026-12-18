"""Player-only sculpt, in metres, Y up and looking along -Z."""
import bpy, bmesh, random
from math import sin,cos,pi,exp,sqrt,asin,atan2
from mathutils import Vector
from couture import finish,strip,anatomy
from tailor import backpack,tops,bottoms,shoes,accessories,swept
from portrait import portrait

def clamp(x):return max(0,min(1,x))
def ease(x,a,b):
    t=clamp((x-a)/(b-a));return t*t*(3-2*t)
def mix(a,b,t):return tuple(x+(y-x)*t for x,y in zip(a,b))
def gauss(x,w):return exp(-(x/w)**2)

def spline(rows,s):
    v=clamp(s)*(len(rows)-1);i=min(len(rows)-2,int(v));t=v-i
    p,q,r,w=[rows[max(0,min(j,len(rows)-1))] for j in [i-1,i,i+1,i+2]]
    return tuple(b+.5*t*(d-a+t*(2*a-5*b+4*d-e+t*(-a+3*b-3*d+e))) for a,b,d,e in zip(p,q,r,w))

def face(g,f):
    S,c,xyz=g['Surface'],g['rgb'],g['xyz'];skin=S();eyes=S();lashes=S();brows=S();lips=S()
    sex='F' if f else 'M';width=.96 if f else 1
    skinColor=c(0xffc9aa if f else 0xf4b58d);blush=c(0xfc8a7a if f else 0xe78b71)
    # Cross-sections follow the chin, mandible, zygoma, brow and occiput.
    rows=[(1.513,.002,-.068,.002),(1.516,.018,-.063,.018),(1.523,.034,-.053,.032),
          (1.537,.05,-.033,.056),(1.555,.064 if f else .068,-.018,.075),
          (1.581,.076,-.01,.087),(1.608,.081,-.008,.091),(1.632,.082,-.005,.097),
          (1.658,.083,-.004,.098),(1.69,.081,-.003,.095),(1.717,.065,.002,.082),
          (1.735,.041,.003,.057),(1.744,.002,.003,.002)]
    def depth(x,y,z):
        a=abs(x);nose=(.018 if f else .021)*gauss(x,.012)*gauss(y-1.588,.011)
        bridge=.010*gauss(x,.011)*gauss(y-1.607,.028)
        ala=.005*gauss(a-.011,.005)*gauss(y-1.584,.006)
        cheeks=.0045*gauss(a-.043,.023)*gauss(y-1.598,.024)
        socket=.0042*gauss(a-.035,.018)*gauss(y-1.62,.011)
        lips=.0032*gauss(a,.023)*gauss(y-1.555,.011)
        return z-nose-bridge-ala-cheeks+socket-lips
    def surface(x,y):
        lo,hi=0,1
        for i in range(12):
            v=(lo+hi)/2
            if spline(rows,v)[0]>y:hi=v
            else:lo=v
        _,r,z,d=spline(rows,(lo+hi)/2)
        return depth(x,y,z-d*max(0,1-(abs(x)/(r*width))**2.36)**(1/2.36))
    def skull(u,t):
        a=(u-.5)*pi*2;y,rx,z,rz=spline(rows,t);x=rx*width*sin(a)
        front=cos(a)>0
        z=z-rz*(max(0,1-abs(sin(a))**2.36)**(1/2.36) if front else cos(a))
        if front:z=depth(x,y,z)
        shade=(.86+.14*ease(y,1.508,1.576))*(1-.12*ease(y,1.648,1.7))
        col=tuple(shade*v for v in skinColor)
        if front:
            q=gauss(abs(x)-.051,.02)*gauss(y-1.593,.014)
            col=mix(col,blush,(.56 if f else .32)*q+.23*gauss(x,.014)*gauss(y-1.585,.009))
            col=mix(col,c(0xb0644e),.22*gauss(abs(x)-.035,.021)*gauss(y-1.628,.011)+.2*gauss(x,.014)*gauss(y-1.579,.0038))
        return (x,y,z),col,'Skull'
    strip(skin,132,86,skull,flip=True)
    def neck(u,t):
        a=u*pi*2;r=(.041 if f else .045)+.025*(1-ease(t,0,.43))+.006*ease(t,.7,1)
        return (r*cos(a),1.398+.172*t,r*sin(a)-.008),mix(skinColor,c(0xb76d53),.34*ease(t,.25,.8)),g['blend']('Chest','Neck',ease(t,.14,.67))
    strip(skin,42,16,neck,flip=True)
    eyeY=1.619 if f else 1.621;half=.0214 if f else .0204;cx=.035
    for side in [-1,1]:
        def ear(u,t):
            a=u*pi*2;ring=sin(pi*t)
            x=side*(.075+.019*cos(a)*ring+.003*sin(a))*width
            y=1.598+.027*ring*sin(a);z=-.016+.013*cos(pi*t)-.005*ring*cos(a)
            return (x,y,z),mix(skinColor,blush,.36*ring),'Skull'
        strip(skin,30,18,ear)
        path=[(side*(.076+.014*cos(a))*width,1.598+.021*sin(a),-.03-.004*cos(a)) for a in [i*.12-1.41 for i in range(33)]]
        swept(skin,path,.0035,skinColor,'Skull')
        swept(skin,[(side*.08*width,1.584,-.031),(side*.086*width,1.597,-.032),(side*.08*width,1.609,-.031)],.0026,c(0xd58670),'Skull')
        def orbit(u,v):
            x=cx+half*(2*u-1);arc=max(0,sin(pi*u))**.71
            y=eyeY+.0029*(u-.5)+arc*((.024 if f else .020)*v-(.010 if f else .0085))
            return side*x,y,surface(x,y)-.0014-.0045*arc*sin(pi*v)
        def pupil(u,v):
            x,y,z=orbit(u,v);dx=(abs(x)-cx+.001);dy=y-eyeY-.0014
            r=sqrt(dx*dx+dy*dy)/(.0115 if f else .0103)
            color=mix(c(0xfff6e9),c(0xc9b6b5),.73*ease(v,.59,1))
            if r<1:
                color=mix(c(0x2a1a21),c(0xa76233),ease(-dy,-.005,.009))
                color=mix(color,c(0x261823),ease(r,.76,.92));color=mix(c(0x170f1b),color,ease(r,.46,.57))
                if (side*dx-.0033)**2+(dy-.0041)**2<.00205**2:color=c(0xfffdfa)
                if (side*dx+.0038)**2+(dy+.0047)**2<.00092**2:color=c(0xffd89a)
            return (x,y,z),color,'Skull'
        strip(eyes,64,38,pupil,flip=side>0)
        for top in (True,False):
            def eyelid(u,t):
                x,y,z=orbit(u,1 if top else 0);line=(.00265 if f else .00215) if top else .00088
                return (x,y+(.5-t)*line*(.35+sin(pi*u)**.4),z-.0007),c(0x331c22 if top else 0x805041),'Skull'
            strip(lashes,38,3,eyelid)
        if f:
            for j in range(3):
                x,y,z=orbit(.82+.057*j,1)
                swept(lashes,[(x,y,z-.0008),(x+side*.003,y+.0012,z-.001),(x+side*.0047,y+.0035,z)],[.0011,.00073,.00016],c(0x342025),'Skull')
        def brow(u,t):
            x=.013+.044*u
            y=eyeY+.023+(sin(pi*u)*.0047)+(.001 if not f else -.0025)*u+(t-.5)*(.0047 if f else .0064)*(.2+sin(pi*u)**.5)*(1-.31*u)
            return (side*x,y,surface(x,y)-.0012-.00086*sin(pi*t)),c(0x3b2725 if not f else 0x513330),'Skull'
        strip(brows,40,4,brow)
        def nostril(u,t):
            x=.005+.006*u;y=1.581+.001*sin(pi*u)+.0011*(t-.5)*sin(pi*u)
            return (side*x,y,surface(x,y)-.00076),c(0x995447),'Skull'
        strip(skin,12,2,nostril)
    def lip(u,t):
        x=.047*(u-.5);v=abs(2*u-1);smile=.0041*v**2
        y=1.557+smile+(t-.52)*(.0103 if f else .008)*sin(pi*u)**.64
        y+=.0011*gauss(v-.27,.19)*ease(t,.6,1)
        hue=mix(c(0xea8c7b if f else 0xe19278),c(0xb95250 if f else 0xb96453),ease(t,.3,.97))
        if abs(t-.5)<.078:hue=c(0x803b39)
        return (x,y,surface(x,y)-.00075-.0015*sin(t*pi)),hue,'Skull'
    strip(lips,48,12,lip,flip=True)
    def morph(obj,names):
        obj.shape_key_add(name='Basis')
        for name in names:
            sk=obj.shape_key_add(name=name,from_mix=False)
            for p in sk.data:
                x,z,y=p.co;d=abs(x)
                if obj.name.startswith(('Gaze','Lids')):
                    v={'Blink':.98,'Down':.27,'Squint':.54,'Startle':-.13,'Yawn':.69}[name]
                    p.co.z-=(y-eyeY+.0025-.0029*(d-cx)/(.042))*v
                elif obj.name.startswith('Brow'):
                    p.co.z+=.005 if name=='Brow' else .004
                elif name=='Smile':
                    p.co.z+=.0042*(d/.024)**2;p.co.x*=1.08
                else:
                    v={'Open':.012,'Talk':.006,'Pant':.0045,'Yawn':.018,'Startle':.009}[name]
                    p.co.z-=v*gauss(d,.016)*ease(1.559+.003*(d/.024)**2-y,-.002,.003)
                    p.co.y+=.0016
    finish(skin,'Face'+sex,'Skin')
    for data,n,kind,keys in [(eyes,'Gaze','Cornea',['Blink','Down','Squint','Startle','Yawn']),(lashes,'Lids','Ink',['Blink','Down','Squint','Startle','Yawn']),
                            (brows,'Brow','Ink',['Brow','Startle']),(lips,'Lips','Lip',['Smile','Open','Talk','Pant','Yawn','Startle'])]:
        morph(finish(data,n+sex,kind),keys)

def fit_hair(ob):
    ob.shape_key_add(name='Basis')
    cap=ob.shape_key_add(name='UnderCap',from_mix=False)
    for p in cap.data:
        x,z,y=p.co
        a=ease(y,1.618,1.683)*(1-ease(-z,.10,.144))
        p.co.x*=1-.18*a;p.co.y*=1-.18*a;p.co.z-=max(0,y-1.633)*.26*a
    if ob.name.endswith(('F01','F02','F04','F05','F06')):
        avoid=ob.shape_key_add(name='ClearPack',from_mix=False)
        for p in avoid.data:
            x,z,y=p.co
            a=ease(y,1.555,1.401)*ease(-z,.005,.06)
            p.co.y-=a*max(0,.308+z);p.co.z+=a*.024

def hairstyle(g,code,style):
    female=code[0]=='F';index=int(code[1:])+(21 if female else 0)
    m=g['Surface']();c=g['rgb'];w=g['blend'];uv=[];rng=random.Random(413+index)
    tones=[c(h) for h in (0x271d20,0x352629,0x3e2d2c,0x302224,0x392728)]
    compact=not female and style==3
    loose=female and style in (3,5,6)
    tied=female and style in (0,1,2)
    def cap(a,t,extra=0):
        front=ease(cos(a),-.04,.9);back=ease(-cos(a),.03,.83)
        edge=1.78-.81*front+.91*back+.021*cos(3*a)
        if female and style==0:edge-=.18*front**4
        b=t*edge
        crown=ease(cos(b),.1,.55)
        return ((.085+extra+.008*crown)*sin(a)*sin(b),1.634+(.117+extra)*cos(b),-.003-(.114+extra+.015*crown)*cos(a)*sin(b))
    def base(u,t):
        if compact:
            a=2*pi*(u-.5)
            t*=1+.126*gauss(a,.83)-.028*gauss(a,.21)
        return g['scalp'](u,t),tones[0],'Skull'
    strip(m,72,22,base,uv)
    # Sweep from the crown to the nape, leaving the helix exposed.
    def nape(u,t):
        a=.98+(2*pi-1.96)*u
        x,y,z=cap(a,.48+.52*t)
        return (x,y+.018*ease(t,.57,1)*gauss(cos(a),.39),z),tones[1],'Skull'
    strip(m,44,10,nape,uv,True)
    def bundle(path,radius,ratio=.56,axis=(0,0,-1),moving=False,shade=None,twist=0,count=12):
        tone=shade or rng.choice(tones[1:]);pts=[Vector(spline(path,j/count)) for j in range(count+1)]
        normal=Vector(axis);prev=None
        for j,p in enumerate(pts):
            t=j/count;v=(pts[min(j+1,count)]-pts[max(0,j-1)]).normalized()
            a=v.cross(normal).normalized() if prev is None else (prev-v*prev.dot(v)).normalized()
            prev=a;b=v.cross(a).normalized()
            r=radius*(.39+.61*sin(t*pi)**.65)*(1-.979*ease(t,.50,1))
            for i in range(11):
                k=2*pi*i/10+twist*t
                point=p+r*(a*cos(k)+b*sin(k)*ratio)
                # Retract the few strand tips that crossed the top of the ear.
                if style==0 and point.y<1.655 and -.011<point.z<.045:
                    point.y+=.019*gauss(point.z-.014,.017)*ease(point.y,1.655,1.619)*ease(point.y,1.573,1.608)
                light=.23*gauss(t-.38,.13)+.084*gauss(t-.54,.06)+.104*gauss(cos(k)-.26,.23)
                color=mix(tone,c(0x855d51),light*(.55+.45*abs(sin(k))))
                m.point(point,color,w('Skull','Hair',ease(t,.01,.76)*.83) if moving else 'Skull');uv.append((i/10,t))
                if i*j:
                    n=len(m.v)-1;m.tris.append((n-12,n-11,n,n-1))
            if j in (0,count):
                n=len(m.v)-11
                for i in range(1,9):m.tris.append((n,n+i,n+i+1) if j else (n,n+i+1,n+i))
    # Crown flow follows the cranium; the side sections end above the ear helix.
    strands=42 if loose else 27
    for i in range(strands):
        a=(i+.19)*2*pi/strands
        s=1 if sin(a)>0 else -1;tilt=rng.uniform(-.025,.03)
        path=[cap(a+s*.25*(1-t),t*(1+tilt),(.002 if compact else .005)*sin(t*pi)) for t in (0,.31,.56,.81,1)]
        if compact:
            path=[]
            for t in (0,.31,.56,.81,1):
                x,y,z=base(((a+.09*(1-t))/(2*pi)+.5)%1,t*.985)[0]
                path.append((x*1.018,y+.003*(1-t),z*1.014))
        if female and style==0 and cos(a)>.32:continue
        if tied and style!=0 and not loose and cos(a)<-.27:
            path[-1]=(.016*sin(a),1.664 if style!=1 else 1.555,.106)
            path[-2]=(.061*sin(a),1.643,.088)
            if style==11:
                path[-2]=(.057*sin(a)-.016,1.621,.096)
                path[-1]=(-.064+.009*sin(a),1.607,.077)
        if loose and cos(a)<.13:
            length={3:.131,5:.244,6:.192}[style]
            x,y,z=cap(a,.84,.006)
            z=max(.028,z);x*=1.08
            path=path[:3]+[(x,1.59,z+.004),(x*1.12,1.521-length*.45,z+.019),(x*.86,1.569-length+rng.uniform(-.012,.012),z+.031)]
            if style==6:
                path[-2]=(x*1.19,1.555-length*.49,z+.054)
                path.insert(-1,(x*.92,1.55-length*.73,z+.014))
                path[-1]=(x*1.22,1.569-length+.012*sin(6*a),z+.037)
            if style==5:
                path[-2]=(x,1.425,z+.045);path[-1]=(x,1.314+.018*cos(a),z+.061)
        if loose and cos(a)<.13:
            bundle(path,.025,.58,(sin(a),.4,-cos(a)),True,count=19)
        else:bundle(path,.015 if compact else .019,.24 if compact else .45,(sin(a),.4,-cos(a)),count=11)
    if loose:
        # A continuous lower layer bridges the tapering ends of the outer locks.
        def mantle(u,t):
            a=pi*(.455+1.09*u);d={3:.158,5:.277,6:.218}[style]
            wave=.009*sin(10*t+2*a)*t if style==6 else 0
            r=.081+.011*sin(2.7*t)+wave+.002*cos(26*a)
            y=1.615-t*(d+.005*sin(17*a)+.005*cos(6*a))
            z=.043-.078*cos(a)+.026*t+.008*sin(t*4)+wave
            return (r*sin(a),y,z),tones[1],w('Skull','Hair',.68*ease(t,0,.8))
        strip(m,64,15,mantle,uv)
    if style==0:
        # Comb guides are specified in head-local coordinates on the design sheets.
        def lock(rows,r,thickness=.54,axis=(0,0,-1),moving=False):
            bundle([(-x*.00078,1.622-y*.00078,-z*.00078) for x,y,z in rows],r*.00078,thickness,axis,moving,twist=.29,count=23)
        for s in [-1,1]:
            def pair(rows,r,depth=.54):lock([(s*x,y,z) for x,y,z in rows],r,depth,(-.39*s,.11,-1))
            if female:
                for j in range(3):
                    pair([(4,-100,108),(12+j*12,-145,65),(31+j*16,-151,-8),(43+j*9,-138,-76),(22,-126,-133)],19,.65)
                pair([(0,-108,90),(22,-139,81),(65,-124,87),(96,-72,66),(114,-39,18),(92,-24,-39)],28,.66)
                pair([(1,-102,101),(29,-123,115),(57,-100,117),(80,-51,94),(103,-16,64),(127,-8,5)],23,.59)
                pair([(0,-108,122),(28,-117,126),(54,-95,122),(69,-53,102),(81,-8,79),(108,11,45)],13,.61)
                pair([(24,-114,114),(51,-93,117),(70,-35,105),(85,5,80),(105,43,27),(111,91,14),(89,129,39)],6,.83)
                pair([(45,-99,107),(59,-53,111),(72,-12,100),(83,27,63),(106,72,29)],3.1,.92)
                for j in range(4):
                    pair([(10,-126+j*4,107),(75,-134+j*20,84),(101,-119+24*j,37),(102,-113+26*j,-23),(91,-118+21*j,-85),(60,-123+8*j,-136),(0,-120,-154)],25,.71)
                pair([(1,-111,121),(10,-123,122),(51,-145,88),(79,-114,52),(98,-87,12)],23,.71)
            else:
                pair([(7,-122,80),(38,-158,46),(84,-137,28),(108,-102,-11),(128,-96,-45)],28,.71)
                pair([(22,-104,83),(61,-128,38),(102,-103,27),(107,-64,-15),(105,-41,-69)],32,.83)
                pair([(25,-92,102),(75,-89,74),(105,-61,47),(108,-23,9),(104,-1,-48)],24,.77)
                pair([(15,-107,90),(42,-136,99),(79,-121,96),(109,-89,63),(142,-89,43)],24,.78)
                pair([(31,-96,104),(75,-91,93),(102,-54,55),(132,-38,1)],25,.6)
                pair([(41,-95,110),(70,-65,112),(102,-31,73),(129,-26,26)],19,.59)
                pair([(61,-73,108),(85,-45,91),(98,-14,62),(109,3,44)],16,.65)
                pair([(70,-74,75),(90,-40,70),(92,-12,63),(87,9,58),(82,49,43)],15,.76)
                pair([(49,-93,94),(78,-73,108),(90,-29,79),(88,13,70),(82,52,53)],9,.75)
                pair([(8,-113,99),(32,-142,89),(74,-132,81),(103,-97,74),(133,-81,32)],14,.68)
                pair([(21,-102,112),(52,-110,116),(89,-97,100),(122,-68,53),(148,-75,3)],13,.57)
                for j in range(3):
                    pair([(54,-126+j*13,99),(99,-103+j*23,54),(119,-70+j*20,5),(111,-57+18*j,-64),(92,-24+27*j,-106)],25,.68)
            for j in range(4):
                pair([(50,-99,-97),(88,-59,-96),(98,-4,-66),(84,50,-67),(64,103+j*6,-49)],18 if not female else 14,.76)
            pair([(14,-98,108),(40,-126,113),(78,-100,110),(87,-47,85),(97,-18,63)],19,.56)
            if female:
                pair([(0,-100,115),(22,-119,119),(57,-115,99),(89,-76,70),(102,-57,17)],15,.6)
            else:
                pair([(11,-144,-18),(54,-158,17),(85,-126,32),(99,-97,13),(120,-82,-15)],25,.7)
        if not female:
            lock([(-21,-110,103),(-44,-128,117),(-74,-101,124),(-105,-63,91),(-138,-42,72)],23,.65)
            lock([(-32,-108,97),(-54,-100,121),(-66,-62,119),(-93,-22,101),(-117,-11,75)],18,.65)
            lock([(-13,-91,102),(-35,-106,125),(-53,-93,128),(-64,-51,121),(-86,-8,95)],14,.74)
            lock([(-30,-114,92),(-18,-152,91),(25,-159,93),(65,-135,81),(103,-141,38)],25,.73)
            lock([(-29,-103,109),(-6,-135,125),(29,-126,130),(70,-96,126),(116,-102,78)],21,.68)
            lock([(-25,-103,114),(-3,-114,133),(21,-102,139),(44,-58,131),(86,-23,99)],18,.66)
            lock([(-22,-93,108),(0,-105,128),(16,-78,135),(12,-42,136),(-7,-16,132)],10,.62)
            lock([(-26,-112,89),(-15,-150,38),(23,-170,22),(55,-148,35),(85,-135,5)],21,.56)
            lock([(-41,-121,84),(-64,-91,108),(-63,-63,115),(-74,-41,111),(-108,-29,88)],9,.63)
            lock([(-3,-117,113),(20,-97,129),(27,-62,129),(17,-24,129)],6,.61)
        else:
            for j in range(11):
                a=2*pi*j/11;x=26*sin(a);z=22*cos(a)
                lock([(x*.39,-115,-82),(x,-132,-145+z),(1.5*x-9,-86,-195+z),(1.6*x-29,-4,-205+z),(1.22*x-47,78,-192+z),(.97*x-55,148,-211+z),(x*.53-41,214+z,-195+z)],23,.88,(1,0,.19),True)
        fit_hair(finish(m,'Hair'+code,'HairFiber',uv));return
    for s in [-1,1]:
        def mirror(pts):return [(s*x,y,z) for x,y,z in pts]
        if not compact:
            bundle(mirror([(.055,1.712,-.063),(.081,1.681,-.056),(.084,1.646,-.045),(.077,1.607,-.044)]),.013,.53,(s,0,-.55))
        if female:
            for j in range(3):
                x=.069+j*.005
                bundle(mirror([(.014+j*.008,1.737,-.062),(.045,1.711,-.087),(.068,1.674,-.076),(x,1.633,-.065),(x+.004,1.588-j*.018,-.056)]),[.009,.006,.004][j],.49,(s*.4,0,-1))
            if style==3:
                bundle(mirror([(.003,1.733,-.06),(.016,1.718,-.093),(.051,1.696,-.105),(.071,1.641,-.071),(.081,1.522,-.038)]),.016,.5)
            if style==6:
                bundle(mirror([(.009,1.738,-.047),(.049,1.70,-.095),(.078,1.637,-.065),(.068,1.568,-.07),(.091,1.507,-.054),(.074,1.437,-.09)]),.016,.54,moving=True,count=23)
            continue
        if compact:continue
        part=0 if female else [0,0,-.036,0,.01,-.006,.032,0,0,-.023][style]
        for j in range(6):
            a=j/5;dx=s*(.009+.077*a);start=part+s*(.004+.019*a)
            fringe=1.648+.036*a+.006*sin(7*j+index)
            if style in (4,9) and not female:fringe+=.032
            if style==1 and not female:fringe+=.011*sin(4*j)+.006*(1-a)
            if female:fringe=1.645+.003*j
            if not female and style==0:fringe+=.011*(1-a)*(.3+s)
            mid=dx+.013*s
            path=[(start,1.736,-.045),(start+.011*s,1.749-.017*a,-.075),
                  (mid*.76,1.717,-.111+.034*a*a),(mid,1.683,-.117+.041*a*a),
                  (dx+.006*sin(index+j),fringe,-.114+.039*a*a)]
            if style==5:
                path[1]=(start+.018*s,1.753,-.081)
                path[-2]=(mid+.009*s,1.69+.01*cos(j),-.118+.035*a*a)
                path[-1]=(dx-.009*s,1.648+.03*a+.009*cos(3*j),-.116+.034*a*a)
                path.insert(-1,(mid-.009*s,1.666+.008*cos(j),-.12+.032*a*a))
            if style==6:
                path[2]=(.032+(mid-.032)*.46,1.725-.009*a,-.103+.028*a*a)
                path[-2]=(dx+.011,1.68+.031*a,-.114+.034*a*a)
                path[-1]=(dx-.024,1.643+.038*a+.021*(s>0),-.111+.029*a*a)
            if style==9:
                path[2]=(mid*.72,1.724,-.1+.019*a*a)
                path[-2]=(mid,1.708,-.096+.035*a*a)
                path[-1]=(dx+.012*s,1.697,-.067+.03*a*a)
            bundle(path,.014 if female else .017,.55,twist=s*.58,count=17)
        if not female:
            for j in range(5):
                t=j/4;z=-.071+.117*t
                p=mirror([(.006,1.744,z*.5),(.041,1.747+.005*sin(j*4),z),(.078,1.723,z),(.087,1.695+.009*cos(j*2),z-.008),(.093,1.685+.016*t,z+.014)])
                if style in (4,9):p[2]=(.081*s,1.731,z+.014)
                bundle(p,.022,.59,(.3*s,1,-.14),twist=.4,count=14)
    if tied:
        high=style not in (1,11);y0=1.681 if high else 1.561
        for side in ([-1,1] if style==8 else [0]):
            x0=.064*side if style!=11 else -.072
            for j in range(9):
                a=j*pi*2/9;x=.017*sin(a);d=.018*cos(a)
                path=[(x0+x*.42,y0+d,.073),(x0+x,y0+.023,.129+d),
                      (x0+x*1.7+.024*side,y0-.035,.177+d),(x0+x*1.46+.032*side,y0-.119,.19+d),
                      (x0+x+.05*side,y0-.178+.021*cos(a),.198+d)]
                if style==1:path=[(x,y0,.068),(x,y0+.006,.128+d),(.058+x,.0+y0-.045,.171+d),(.094+x,1.42,.196+d)]
                if style==2:path=[(x,1.711,.041),(x*2,1.756,.049+d),(x*1.6,1.769,.063+d),(.007,1.748,.085)]
                if style==11:
                    path=[]
                    for step in range(25):
                        u=step/24;twine=7*pi*u+2*pi*(j//3)/3
                        core=spline([(-.061,1.622,.080),(-.074,1.577,.055),(-.077,1.524,-.014),(-.085,1.482,-.096),(-.101,1.410,-.145),(-.102,1.333,-.163)],u)
                        path.append((core[0]+.014*sin(twine)+.003*(j%3-1),core[1]+.007*cos(twine),core[2]+.008*cos(twine)))
                bundle(path,.019,.73,(1,0,0),style!=2,count=17)
            if style==11:
                cord=[(-.069+.025*cos(i*pi/10),1.595-.011*sin(i*pi/10),.068+.021*sin(i*pi/10)) for i in range(23)]
                swept(m,cord,.0035,c(0x624048),'Skull')
                uv.extend([(0,0)]*(len(m.v)-len(uv)))
            else:bundle([(x0-.025,y0,.105),(x0,y0+.009,.112),(x0+.026,y0,.105)],.011,.85,(0,1,0),shade=c(0x624048))
    fit_hair(finish(m,'Hair'+code,'HairFiber',uv))

def lod_mesh(g,source,name,ratio):
    src=bpy.data.objects[source];obj=src.copy();obj.data=src.data.copy();obj.name=obj.data.name=name
    g['scene'].collection.objects.link(obj);bpy.context.view_layer.objects.active=obj
    if obj.data.shape_keys:obj.shape_key_clear()
    mod=obj.modifiers.new('Silhouette','DECIMATE');mod.ratio=ratio
    obj.modifiers.move(len(obj.modifiers)-1,0);bpy.ops.object.modifier_apply(modifier=mod.name)
    return obj

def crowd_meshes(g,sex):
    for detail in [0,1]:
        copies=[];bpy.ops.object.select_all(action='DESELECT')
        for base,ratio in [('Student',.54),('Arms',.34),('Jeans',.43),('Sneakers',.49),('Soles',.64),('Cuff',.47),('Neckline',.43)]:
            o=lod_mesh(g,base+sex,'Part'+base+sex,ratio*(1 if not detail else .37))
            o.data.materials.clear();o.data.materials.append(bpy.data.materials['Pique']);copies.append(o)
        for o in copies:o.select_set(True)
        bpy.context.view_layer.objects.active=copies[0];bpy.ops.object.join()
        copies[0].name=copies[0].data.name='CampusLOD'+str(detail)+sex
    lod_mesh(g,'Face'+sex,'Profile'+sex,.088)
    for code,_,style in g['parts']['hairStyles'][sex]:
        fit_hair(lod_mesh(g,'Hair'+code,'Cut'+code,.174))

def close_grip(ob):
    # In the wrist bind frame the handle axis runs along Z. Curl each finger
    # around the grip, preserving the cross section and opposing the thumb.
    ob.shape_key_add(name='Basis')
    key=ob.shape_key_add(name='Handle',from_mix=False)
    for p in key.data:
        x,z,y=p.co
        if y>=.799:continue
        s=1 if x>0 else -1
        v=ease(.799-y,0,.049);u=max(0,.759-y)
        thumb=ease(abs(z),.026,.047)*ease(.742-y,0,-.031)
        theta=min(3.76,u/.031)*(1-.5*thumb)
        radius=.031+max(-.009,min(.009,(abs(x)-.179)*.74))
        px=.18746-.023+radius*cos(theta)
        py=.754-radius*sin(theta)
        p.co.x=x+(s*px-x)*v
        p.co.z=y+(py-y)*v

def assemble(g,sex):
    f=sex=='F';portrait(g,sex);anatomy(g,sex,arms_only=True)
    for code,_,style in g['parts']['hairStyles'][sex]:hairstyle(g,code,style)
    backpack(g,sex);tops(g,sex);bottoms(g,sex);shoes(g,sex);accessories(g,sex)
    arms=bpy.data.objects['Arms'+sex]
    hand=arms.copy();hand.data=arms.data.copy();hand.name=hand.data.name='Hands'+sex
    g['scene'].collection.objects.link(hand)
    bm=bmesh.new();bm.from_mesh(hand.data)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z>.885],context='VERTS')
    bm.to_mesh(hand.data);bm.free()
    for ob in g['scene'].objects:
        if ob.type!='MESH' or not ob.name.endswith(sex):continue
        name=ob.name[:-1];mesh=ob.data
        if name in ['Arms','Hands','Watch','Book']:
            for p in mesh.vertices:
                x,z,y=p.co;s=1 if x>0 else -1
                p.co.x=s*(.18746+(abs(x)-.206)*.945-.011*ease(.755-y,0,.094))
                if y<.767:p.co.y*=1-.22*ease(.767-y,0,.096)
        elif name.startswith('Layer') or name=='Student':
            for p in mesh.vertices:
                x,z,y=p.co;s=1 if x>0 else -1
                arm=sum(j.weight for j in p.groups if ob.vertex_groups[j.group].name.endswith(('Arm','Forearm','Clavicle')))
                inset=.01854*arm+.009*(1-arm)*ease(abs(x),.095,.189)*ease(y,1.11,1.34)
                dx=-s*inset-.093*arm*(x-s*.206);dy=-.016*arm*ease(y,1.297,1.421)
                delta=Vector((dx,-.096*z*arm,dy))
                for key in mesh.shape_keys.key_blocks:key.data[p.index].co+=delta
                p.co+=delta
        elif name in ['Satchel','Zip','Bottle']:
            for p in mesh.vertices:
                x,z,y=p.co
                if z<-.131:p.co.y+=.018
                elif y>1.05:
                    p.co.x*=.94;p.co.z+=.005*ease(y,1.401,1.435)
                    p.co.y-=.013*ease(z,.04,.128)
        mesh.update()
    for ob in [arms,hand]:close_grip(ob)
    if f:
        for ob in list(g['scene'].objects):
            if ob.type!='MESH':continue
            if not (ob.name in ['FaceF','NecklineF','GlassesF','BudsF','CapF','MaskF','BrowF','GazeF','LidsF','LipsF'] or ob.name.startswith('HairF')):continue
            origin=Vector((0,.019,1.545))
            for v in ob.data.vertices:
                if ob.name=='NecklineF' and v.co.z<1.567:continue
                delta=(v.co-origin)*.056
                if ob.data.shape_keys:
                    for key in ob.data.shape_keys.key_blocks:key.data[v.index].co+=delta
                v.co+=delta
            ob.data.update()
    crowd_meshes(g,sex)
    return bpy.data.objects['Student'+sex]
