"""Profile-guided facial sculpture. Units below are pixels on the supplied orthographic studies."""
from math import pi,sin,cos,sqrt,exp,atan2,asin
import bpy
from couture import finish,strip
from auricle import add_ears

def smooth(x,a,b):
    v=max(0,min(1,(x-a)/(b-a)));return v*v*(3-2*v)
def bump(x,r):return exp(-(x/r)**2)
def section(rows,y):
    i=next((j for j in range(len(rows)-1) if rows[j+1][0]>=y),len(rows)-2)
    a,b=rows[i],rows[i+1];p,q=rows[max(0,i-1)],rows[min(len(rows)-1,i+2)]
    t=(y-a[0])/(b[0]-a[0]);span=b[0]-a[0]
    return [(1-t)**2*((1+2*t)*a[j]+t*span*(b[j]-p[j])/(b[0]-p[0]))+t*t*((3-2*t)*b[j]-(1-t)*span*(q[j]-a[j])/(q[0]-a[0])) for j in (1,2,3)]

def portrait(g,sex):
    f=sex=='F';S=g['Surface'];m=S();neck=S();uv=[];info=[];c=g['rgb'];unit=.000777 if not f else .000787
    eyeY=1.622;chin=133 if f else 139
    rows=[(-156,1,8,-8),(-150,40,53,-47),(-126,77,101,-91),(-104,93,120,-105),(-74,99,131,-117),(-48,98,132,-124),(-30,96,132,-127),(-14,94,128,-128),(0,92,124,-127),(21,90,127,-123),(41,87,128,-112),(63,80,127,-94),
          (84,68 if f else 74,132,-68),(100,56 if f else 65,130,-36),(116,39 if f else 50,130,14),(chin-5,23 if f else 28,125,67),(chin,2,109,105)]
    def forward(x,y):
        u=abs(x);bridge=(10 if f else 12)*bump(x,12)*bump(y-21,33)
        tip=(19 if f else 21)*bump(x,15)*bump(y-52,14)
        ala=6.6*bump(u-11,7)*bump(y-52,7)
        orbit=-3.3*bump(u-43,25)*bump(y,17)+4.2*bump(u-41,26)*bump(y+23,10)
        eye=4.9*bump(u-36,17)*bump(y,11)-4.8*bump(u-61,14)*bump(y,17)
        cheek=(7.2 if f else 4.7)*bump(u-54,24)*bump(y-27,28)
        ala-=3.3*bump(u-10,4.2)*bump(y-56,2.9)
        mouthGroove=-2.2*bump(u,5)*bump(y-68,8)-1.4*bump(u,26)*bump(y-83,2.5)
        mouth=2.3*bump(u,28)*bump(y-78,5.6)+1.8*bump(u,22)*bump(y-88,4.8)-1.4*bump(u,24)*bump(y-97,7)
        muzzle=4.4*bump(u,43)*bump(y-84,21)+2.6*bump(u,42)*bump(y-116,17)
        return bridge+tip+ala+orbit+eye+cheek+mouth+muzzle+mouthGroove
    def shell(a,y):
        r,front,back=section(rows,y)
        x=r*sin(a);v=cos(a);center=(front+back)*.5
        if v>0:
            z=center+(front-center)*max(0,1-abs(sin(a))**2.45)**(1/2.45)+forward(x,y)*smooth(v,0,.57)
            radius=sqrt(((abs(x)-41)/24)**2+(y/14)**2)
            socket=1-smooth(radius,.83,1.48)
            z+=socket*(min(z,max(z-7,globe(abs(x),y)-1.1))-z)
        else:z=center+v*(front-center)
        return x,z
    def globe(x,y):return 87+sqrt(max(1,36.5**2-(x-31)**2-y*y))
    def surface(x,y):return shell(asin(min(.999,abs(x)/section(rows,y)[0])),y)[1]
    def scalp(u,t):
        a=(u-.5)*2*pi;front=smooth(cos(a),.02,.82)
        y=-156+t*(166-(99 if f else 98)*front-15*bump(a,.42)+52*smooth(-cos(a),0,.92))
        x,z=shell(a,y)
        return (unit*x*1.038,eyeY-unit*y+.002,-unit*z*1.035)
    g['scalp']=scalp
    def head(u,t):
        a=(u-.5)*2*pi;y=-156+(chin+156)*t;v=cos(a);x,z=shell(a,y)
        lift=smooth(y,61,chin)*smooth(103-z,0,148)*31
        info.append((x,y,z))
        uv.append((.5-x/256 if v>=.02 else (.018 if x>=0 else .982),1-(190+y)/356))
        tint=.97+.03*smooth(v,0,.7)
        # Local offsets on the approved 04e399e8 surface. Keep the original
        # frontal projection, expression masks and eye spacing.
        jaw=smooth(y,66,122)
        lower=jaw*(1-smooth(z,36,112))
        drop=lower*(7 if f else 10)*bump(z-9,62)
        drop+=smooth(y,101,chin)*(1.5 if f else 3.7)
        # The posterior skull turns into the nape behind the ear. The jaw
        # descends in front of it before turning toward the chin.
        ramus=1-smooth(z,-4,27)
        angle=(93 if f else 98)+.41*max(0,z-11)
        under=smooth(y-lift+drop,angle-7,angle+9)
        behind=smooth(y,46,88)*ramus
        x*=1-(.20*behind+.16*under*(1-smooth(z,44,98)))
        drop-=behind*(11 if f else 10)*bump(z+29,40)
        drop-=smooth(y,99,132)*bump(z-61,25)*(3.2 if f else 3.5)
        # Bring the chin behind the lower lip and round the underside.
        recess=(7.4 if f else 2.3)*smooth(y,83,112)*smooth(z,48,119)
        lip=smooth(y,70,79)*smooth(z,90,119)
        recess+=lip*((4.1 if f else 1.3)*bump(y-81,13)*bump(x,29)-1.8*bump(y-87,5)*bump(x,21))
        recess+=lip*((1.7 if f else 2.5)*bump(y-107,9)*bump(x,27)+2.1*bump(y-chin+1,5))
        if not f:
            nose=smooth(z,105,120)*(1-smooth(abs(x),9,16))*smooth(y,-19,-5)*(1-smooth(y,57,66))
            z+=nose*(1.88*bump(x,9)*bump(y-6,26)+1.15*bump(x,10)*bump(y-34,16)
                     +2.23*bump(x,12)*bump(y-52,13))
        shade=.13*lower+.17*behind+.17*under*(1-smooth(z,60,112))
        jawWeight=smooth(y,79,94)*smooth(z,15,92)
        return (unit*x,eyeY-unit*(y-lift+drop),-unit*(z-recess)),(tint-shade,tint-1.2*shade,tint-1.32*shade),g['blend']('Skull','JawControl',jawWeight)
    strip(m,140,119,head)
    ob=finish(m,'Face'+sex,'Portrait'+sex,uv)
    tex=bpy.data.images.load(str(g['ROOT']/('src/actors/assets/textiles/portrait-'+sex+'.png')),check_existing=True)
    tex.pack();tree=ob.data.materials[0].node_tree
    image=tree.nodes.new('ShaderNodeTexImage');image.image=tex;image.location=(-370,210)
    tree.links.new(image.outputs[0],tree.nodes['Principled BSDF'].inputs['Base Color'])
    ob.shape_key_add(name='Basis')
    for key in ['Blink','Smile','Open','Talk','Brow','Squint','Down','Yawn','Startle','Pant','Cheeks','Jaw']:
        form=ob.shape_key_add(name=key,from_mix=False)
        for i,(x,y,z) in enumerate(info):
            u=abs(x);dx=dy=dz=0
            if key=='Cheeks':dx=x*.078*bump(y-33,55)
            elif key=='Jaw':dx=x*.115*bump(y-95,29)
            elif z<76:continue
            elif key in ('Blink','Squint','Down','Startle'):
                lid=smooth(u,12,24)*(1-smooth(u,57,77))*bump(y,22)
                dy=(7-max(-13,min(12,y)))*lid*{'Blink':.14,'Squint':.31,'Down':.22,'Startle':-.19}[key]
                dz=(-1.9 if key=='Blink' else -3.1)*lid
                if key=='Startle':dy-=6*bump(u-42,27)*bump(y+30,11)
            elif key=='Smile':
                dy=-5*bump(u-31,12)*bump(y-81,13);dx=x*.083*bump(y-81,12)*bump(u-27,21)
            elif key=='Brow':dy=-5*bump(u-40,28)*bump(y+31,12)
            else:
                a={'Open':8,'Talk':5,'Yawn':16,'Pant':3}[key]
                dy=a*.12*smooth(y,78,88)*bump(u,36)*bump(y-87,9);dz=-.23*dy
            if dx or dy or dz:form.data[i].co+=g['xyz'](unit*dx,-unit*dy,-unit*dz)
    base=c(0xffc39c if f else 0xf5b28b)
    def throat(u,t):
        a=2*pi*u;r=(.037 if f else .044)+.019*(1-smooth(t,0,.47))+.007*smooth(t,.68,1)
        front=smooth(-sin(a),.12,.98)
        hollow=(.0125 if f else .009)*smooth(t,.19,.47)*(1-smooth(t,.57,.74))
        back=smooth(sin(a),-.18,.98)
        nape=(.015 if f else .017)*smooth(t,.16,.54)+.014*smooth(t,.6,1)
        mastoid=.009*bump(t-.86,.17)*bump(sin(a)-.33,.54)
        col=tuple(k*(.96-.37*smooth(t,.42,.73)+.105*back) for k in base)
        return ((r+mastoid)*cos(a),1.394+.183*t+.024*back*t**3,r*sin(a)-.012+front*hollow+back*nape),col,g['blend']('Chest','Neck',smooth(t,.2,.68))
    strip(neck,48,34,throat,flip=True)
    add_ears(g,neck,base,f)
    finish(neck,'Neckline'+sex,'Skin')
    from features import features
    features(g,sex,unit,eyeY,globe,surface,smooth)
