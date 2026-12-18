"""Concentric eye and lip loops in design-sheet units, facing -Z."""
from math import pi, sin, cos, sqrt, exp
from couture import finish, strip

def features(g,sex,unit,eye,globe,surface,ease):
    f=sex=='F'
    S,c,w=g['Surface'],g['rgb'],g['blend']
    gaze,lids,brow,lips=S(),S(),S(),S()
    closure=[]
    def point(x,y,z):return (unit*x,eye-unit*y,-unit*z)
    def mix(a,b,t):return tuple(x+(y-x)*t for x,y in zip(a,b))
    skin=c(0xffc299 if f else 0xf6b58d)
    for s,label in g['SIDES']:
        def white(u,t):
            x=21+43*u;arc=sin(pi*u)**.64
            y=4-6*u+arc*(t-.5)*32
            return point(s*x,y,globe(x,y)),mix(c(0xf1dfd1),c(0xbe9386),ease(-y,-1,9)), 'Skull'
        strip(gaze,48,17,white,flip=s<0)
        def iris(u,t):
            r=(12.2 if f else 10.7)*t;a=2*pi*u
            x=40.7+r*cos(a);y=-.8+r*sin(a)
            col=mix(c(0x39201b),c(0xc47436),ease(y,-5,11)*(.88+.12*sin(a*39)))
            col=mix(c(0x190f18),col,ease(t,.48,.56)*(1-ease(t,.82,.98)))
            shine=exp(-((s*(x-40.7)-3.6)**2+(y+5.2)**2)/3.4)
            col=mix(col,c(0xfff8ef),min(1,shine*2.6))
            return point(s*x,y,globe(x,y)+.48),col,'Eye'+label
        strip(gaze,64,21,iris,flip=s>0)
        # The outer loop sinks into the cheek. Both lash edges converge on
        # the same arc at full closure, in front of the rotating cornea.
        def lid(u,t):
            a=u*2*pi;b=cos(a);h=sin(a);upper=h<0
            x=42.5+b*(21.1+8*t)
            seam=3.9-3.8*b+3.4*(1-b*b)
            opening=(11.8 if f else 9.1) if upper else (9.5 if f else 7.9)
            y=3.6-3.4*b+opening*h-2.9*(1-b*b)
            outside=1-3*b+22*h
            def edge(y0):
                y=y0+(outside-y0)*t
                sclera=globe(x,y)+1.48+.75*sin(t*pi)
                cheek=surface(x,y)
                z=max(sclera,cheek+.36)
                z+=(cheek-.75-z)*ease(t,.29,1)
                return point(s*x,y,z)
            neutral=edge(y);shut=edge(seam+(.25 if upper else -.25))
            if upper:shut=(*shut[:2],shut[2]-unit*3.8*sin(t*pi)**1.6*abs(h))
            closure.append(g['xyz'](*shut)-g['xyz'](*neutral))
            width=(.26 if f else .205) if upper else .025
            line=mix(c(0x351a16 if upper else 0x9c5844),skin,ease(t,width*.56,width*1.31))
            if upper:line=mix(line,c(0x9f5033),.25*exp(-((t-.46)/.103)**2))
            return neutral,line,'Skull'
        strip(lids,80,16,lid,flip=s>0)
        def arch(u,t):
            x=14+59*u
            y=(-29 if f else -25)-(6.4 if f else 4.3)*sin(pi*u)+3.8*ease(u,.68,1)
            y+=(t-.5)*(9 if f else 11)*(.18+.82*sin(pi*u)**.45)*(1-ease(u,.62,1))
            z=surface(x,y)+.8+1.85*sin(t*pi)
            return point(s*x,y,z),mix(c(0x39201c),c(0x764631),.34+.21*cos(134*u+t*2)), 'Skull'
        strip(brow,44,6,arch,flip=s<0)
    obj=finish(gaze,'Gaze'+sex,'Cornea')
    obj.shape_key_add(name='Basis')
    closed=obj.shape_key_add(name='Blink',from_mix=False)
    for p in closed.data:p.co.y-=unit*5.3*ease(p.co.z,eye+.002,eye+.009)
    obj=finish(lids,'Lids'+sex,'LidSkin')
    obj.shape_key_add(name='Basis')
    for name,factor in [('Blink',1),('Squint',.45),('Down',.31),('Startle',-.14)]:
        key=obj.shape_key_add(name=name,from_mix=False)
        for p,d in zip(key.data,closure):p.co+=factor*d
    obj=finish(brow,'Brow'+sex,'BrowFiber');obj.shape_key_add(name='Basis')
    for name,dy in [('Brow',5),('Startle',8),('Frown',-5)]:
        key=obj.shape_key_add(name=name,from_mix=False)
        for p in key.data:p.co.z+=unit*dy*(1-ease(abs(p.co.x)/unit,18,75))
    def mouth(u,t):
        a=2*pi*u;b=cos(a);h=sin(a);upper=h<0
        x=b*(30+3*t);y=(82 if not f else 81)-4.2*b*b
        y+=h*(.41+t*((5.1+2.2*sin(b*6)**2) if upper else 8.4))
        depth=surface(x,y)+(.4 if f else 1.3)+.42*sin(t*pi)-3.6*ease(t,.36,1)
        hue=mix(c(0x63251e),c(0xd16b54 if upper else 0xf69779),ease(t,0,.22))
        return point(x,y,depth),mix(hue,skin,ease(t,.49,1)),w('Skull','JawControl',ease(h,-.07,.55))
    strip(lips,80,10,mouth,flip=True)
    def inside(u,t):
        x=(u-.5)*60;y=(82 if not f else 81)-4.2*(2*u-1)**2+(t-.5)*1.6*sin(pi*u)
        return point(x,y,surface(x,y)+(.16 if f else 1)),c(0x64261c),'Skull' if t==0 else 'JawControl'
    strip(lips,40,1,inside)
    obj=finish(lips,'Lips'+sex,'Vermilion');obj.shape_key_add(name='Basis')
    smile=obj.shape_key_add(name='Smile',from_mix=False)
    for p in smile.data:
        q=ease(abs(p.co.x)/unit,4,31);p.co.z+=unit*q*5;p.co.x*=1+.08*q
