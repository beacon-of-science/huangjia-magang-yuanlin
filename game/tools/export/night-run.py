"""Frame-accurate edit of the Shunde campus action trailer. See docs/gameplay/README.md."""
import json
import math
import os
from functools import lru_cache
from pathlib import Path
import subprocess as sp
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
from scipy.ndimage import gaussian_filter, sobel

ROOT=Path('local/renders/night-run')
W,H,FPS=1920,1080,24
FONT=Path(os.getenv('FILM_FONTS') or Path(os.getenv('WINDIR', '.')) / 'Fonts')
INK='#0c1020'
PAPER='#fff8e7'
PINK='#ff467c'
MINT='#63ffcf'
YELLOW='#ffca46'
FF=['ffmpeg','-v','error','-xerror','-nostdin','-y']
HOLD=1080
SPEECH=json.loads((ROOT/'speech.json').read_text(encoding='utf8'))

# Start frame, capture, source in and out. Each beat is fifteen frames.
PLAN=[
    (0,'gate',0,48),(42,'drive',0,42),(84,'tank',4,70),
    (150,'rewind',0,0),(180,'skyline',0,54),(216,'shop',2,48),(245,'lens',0,25),
    (270,'call',14,74),(330,'mission',0,0),
    (360,'sprint',0,30),(390,'avenue',4,44),(420,'whip',10,65),
    (465,'drive',36,81),(510,'flyby',10,87),(555,'tank',64,94),
    (585,'chase',1,58),(642,'leap',1,40),(681,'swim',3,42),
    (720,'paw',0,72),(804,'chase',59,119),(864,'lens',26,62),
    (900,'bust',0,60),(960,'busted',0,0),(990,'title',0,0)]
LINES={
    'report':('校卫台','北门，报告一下。对方开的什么车？'),
    'tank':('北门','坦克。'),
    'invite':('阿穗','喂，如意坊，最后一份咖喱鱼蛋。'),
    'clock':('阿穗','给你三十秒。'),
    'shortcut':('你','没问题，我抄个近路。'),
    'warning':('校卫台','白衣服的同学，靠边停车！'),
    'backup':('北门','呼叫增援！他下水了！'),
    'cat':('校卫台','等等，他在干什么？'),
    'paw':('北门','他在……跟猫握手。'),
    'where':('阿穗','喂？你到哪儿了？'),
    'post':('你','到了。北门，值勤岗。'),
    'food':('阿穗','那我帮你打包吧。')}
COLORS={'校卫台':'#77e5ff','北门':YELLOW,'阿穗':'#ff8eaf','你':MINT}


def ease(x):
    x=min(1,max(0,x))
    return x*x*(3-2*x)


def src(name):
    folder='road' if name in ('drive','flyby','tank') else 'cast' if name in ('chase','bust','sprint') else 'campus'
    return ROOT/folder/(name+'.mp4')


@lru_cache(None)
def font(size,style='cn'):
    name={'cn':'NotoSansSC-VF.ttf','black':'impact.ttf','narrow':'ARIALNBI.TTF','italic':'arialbi.ttf','mono':'bahnschrift.ttf'}[style]
    f=ImageFont.truetype(str(FONT/name),size)
    if style=='cn':f.set_variation_by_axes([900])
    return f


def text(d,xy,s,size,color=PAPER,anchor='lm',sw=0,style='cn',outline=INK):
    d.text(xy,s,font=font(size,style),anchor=anchor,fill=color,stroke_width=sw,stroke_fill=outline)


def plate(w,h):
    return Image.new('RGBA',(w,h))


def skew(c,amount=.17):
    w,h=c.size
    return c.transform((w+round(h*amount),h),Image.Transform.AFFINE,(1,amount,-h*amount,0,1,0),Image.Resampling.BICUBIC)


def stamp(s,size,fill=PAPER,sw=9,face='cn',tilt=.15):
    f=font(size,face)
    w=round(f.getlength(s))+size
    layer=plate(w,2*size);d=ImageDraw.Draw(layer)
    for dy,edge,stroke in [(sw,INK,sw+3),(0,INK,sw)]:
        text(d,(w//2, size+dy),s,size,fill,'mm',stroke,face,edge)
    layer=skew(layer,tilt)
    return layer.crop(layer.getbbox())


def put(im,layer,cx,cy,scale=1):
    if scale<=.01:return
    if scale!=1:
        layer=layer.resize((max(1,round(layer.width*scale)),max(1,round(layer.height*scale))),Image.Resampling.BICUBIC)
    im.paste(layer,(round(cx-layer.width/2),round(cy-layer.height/2)),layer)


def crop(im,width,height,fx=.5,fy=.5,zoom=1):
    scale=max(width/im.width,height/im.height)*zoom
    w,h=width/scale,height/scale
    left=max(0,min(im.width-w,fx*im.width-w/2))
    top=max(0,min(im.height-h,fy*im.height-h/2))
    return im.resize((width,height),Image.Resampling.BICUBIC,box=(left,top,min(im.width,left+w),min(im.height,top+h)))


def still(name,n):
    raw=sp.check_output([*FF,'-ss',str(n/24),'-i',src(name),'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'])
    return Image.frombytes('RGB',(W,H),raw)


def comic(im,bright,shade,blend=.61):
    # Edge-directed ink, reduced tonal bands and a rotated print screen.
    rgb=np.array(ImageEnhance.Color(im).enhance(1.52).filter(ImageFilter.GaussianBlur(1.45)),np.float32)
    luminance=(rgb[:,:,0]*.25+rgb[:,:,1]*.64+rgb[:,:,2]*.11)
    v=np.clip((luminance-20)/204,0,1)
    y,x=np.indices(v.shape,dtype=np.float32)
    dots=np.cos(.58*x+.23*y)*np.cos(.58*y-.23*x)
    levels=(np.floor(np.clip(v*6.05+.45+.28*dots,0,6))/6)[:,:,None]
    mid=np.array(shade,np.float32);high=np.array(bright,np.float32)
    tint=np.minimum(1,levels*1.72)*mid+(1-np.minimum(1,levels*1.72))*[11,14,31]
    tint+=np.maximum(0,(levels-.58)*2.38)*(high-mid)
    tone=tint*blend+np.clip((rgb-116)*1.22+117,0,255)*(1-blend)
    edge=gaussian_filter(luminance,1.22)
    outline=np.clip((np.hypot(sobel(edge,0),sobel(edge,1))-62)/92,0,.96)
    ink=np.maximum(outline,.23*(dots>.59)*(v<.74))[:,:,None]
    result=tone*(1-ink)+ink*[9,12,26]
    return Image.fromarray(np.clip(result,0,255).astype('uint8'))


def panel(im,srcim,polygon,at=(.5,.5),zoom=1):
    left=min(p[0] for p in polygon);top=min(p[1] for p in polygon)
    w=max(p[0] for p in polygon)-left;h=max(p[1] for p in polygon)-top
    patch=crop(srcim,w,h,*at,zoom)
    mask=Image.new('L',(w,h));d=ImageDraw.Draw(mask)
    d.polygon([(x-left,y-top) for x,y in polygon],fill=255)
    im.paste(patch,(left,top),mask)
    ImageDraw.Draw(im).line(polygon+[polygon[0]],fill=INK,width=16,joint='curve')


def artwork():
    peach=((255,239,170),(250,75,46));teal=((164,255,228),(10,154,167))
    pink=((255,209,168),(238,53,120));gold=((255,252,195),(252,149,40))
    blue=((216,233,255),(75,95,207))
    shots={
      'call':(74,gold),'tank':(40,teal),'lens':(36,pink),'drive':(32,peach),
      'chase':(42,blue),'paw':(45,gold),'bust':(29,peach),'skyline':(48,pink)}
    for name,(i,palette) in shots.items():
        frame=still(name,i)
        comic(frame,*palette,.54).save(ROOT/(name+'-ink.png'))
    poster=Image.new('RGB',(W,H),INK)
    pieces=[('call',[(0,0),(686,0),(524,634),(0,531)],(.549,.29),1.45),
            ('skyline',[(686,0),(1303,0),(1414,507),(524,634)],(.68,.54),1.48),
            ('lens',[(1303,0),(1920,0),(1920,600),(1414,507)],(.501,.315),1.48),
            ('drive',[(0,531),(759,631),(703,1080),(0,1080)],(.52,.5),1),
            ('chase',[(759,631),(1414,507),(1316,1080),(703,1080)],(.47,.14),1.13),
            ('paw',[(1414,507),(1920,600),(1920,1080),(1316,1080)],(.405,.545),1.85)]
    for key,polygon,focus,zoom in pieces:
        panel(poster,art(key),polygon,focus,zoom)
    # Place the cast below the central title, between the two foreground panels.
    panel(poster,art('bust'),[(744,724),(1380,680),(1316,1080),(703,1080)],(.465,.375),1.06)
    ImageDraw.Draw(poster).rectangle((0,0,W-1,H-1),outline=INK,width=22)
    poster.save(ROOT/'panels.png')
    logo=plate(1150,950);d=ImageDraw.Draw(logo)
    d.polygon([(156,180),(1034,95),(968,435),(1090,419),(954,733),(706,749),(681,834),(248,864),(284,777),(96,798),(170,475),(102,483)],fill=INK)
    d.polygon([(121,246),(81,257),(124,158),(550,143),(524,168),(154,188)],fill=PINK)
    d.polygon([(1014,721),(1085,475),(1115,475),(1057,731),(783,762)],fill=MINT)
    put(logo,stamp('MGCollege',139,PAPER,10,'black'),591,158)
    put(logo,stamp('夜宵行动',216,YELLOW,12),578,371)
    put(logo,stamp('NIGHT RUN',152,MINT,11,'black'),574,573)
    text(d,(567,702),'皇家马岗园林',62,PAPER,'mm')
    text(d,(545,801),'V 1.02',46,YELLOW,'mm',style='italic')
    logo=logo.rotate(4.2,Image.Resampling.BICUBIC,expand=True)
    logo=logo.crop(logo.getbbox());logo.save(ROOT/'logo.png')
    put(poster,logo,961,487,.714);poster.save(ROOT/'cover.webp',quality=95,method=6)
    # Use geometry that the game exports, without changing its navigation data.
    script="import{lanes,parks,footprints,water}from'./src/world/map/layout.js';console.log(JSON.stringify({lanes,parks,footprints,water}))"
    data=json.loads(sp.check_output(['node','--input-type=module','-e',script]))
    plan=Image.new('RGB',(2350,2050),'#161c29');d=ImageDraw.Draw(plan)
    def xy(pt):return (round(790+pt[0]*2.25),round(248-pt[1]*2.25))
    for group,color in [('water','#176976'),('parks','#23453f'),('footprints','#4b5462')]:
        for f in data[group]:
            d.polygon([xy(p) for p in f['ring']],fill=color)
    for lane in data['lanes']:
        d.line([xy(p) for p in lane['points']],fill='#697683' if lane['foot'] else '#d5dddf',width=4 if lane['foot'] else 11,joint='curve')
    d.line([xy(p) for p in [(27,-23),(26,-237),(237,-239),(262,-245),(289,-253),(320,-273),(370,-323),(448,-330),(444,-429)]],width=12,fill='#e953b6',joint='curve')
    plan.save(ROOT/'route.png')


@lru_cache(None)
def art(name):
    return Image.open(ROOT/(name+'-ink.png')).convert('RGB')


@lru_cache(None)
def asset(name):
    return Image.open(ROOT/(name+'.png')).copy()


def media(name,first,last,length):
    if first==last:
        for _ in range(length):yield None
        return
    # Grade sunlit footage with cooler blacks and a warm highlight roll-off.
    curves="r='0/0.023 .26/.236 .6/.66 1/1':g='0/.036 .22/.192 .63/.649 1/.984':b='0/.085 .22/.24 .59/.568 1/.919'"
    vf='eq=saturation=1.24:contrast=1.035,curves='+curves+',format=rgb24'
    end=last
    cmd=[*FF,'-threads','3','-ss',str(first/FPS),'-i',src(name),'-vf',vf,'-frames:v',str(end-first),'-pix_fmt','rgb24','-f','rawvideo','-']
    with sp.Popen(cmd,stdout=sp.PIPE) as player:
        prev=-1
        for j in range(length):
            u=j/(length-1)
            if end-first>length+6:u=.54*u+.46*ease(u)
            target=round(u*(end-first-1))
            while prev<target:
                data=player.stdout.read(W*H*3)
                if len(data)!=W*H*3:raise ValueError((name,prev,first,end))
                prev+=1
            yield Image.frombytes('RGB',(W,H),data)
        assert player.wait()==0


@lru_cache(None)
def word(s,size,fill,angle=0,sw=7,style='cn'):
    return stamp(s,size,fill,sw,style).rotate(angle,Image.Resampling.BICUBIC,expand=True)


def star(d,x,y,r,col):
    points=[]
    for n in range(10):
        a=n*math.pi/5-math.pi*.5
        radius=r if n%2==0 else .475*r
        points.append((x+radius*math.cos(a),y+radius*math.sin(a)))
    d.polygon(points,fill=col,outline=INK,width=3)


def hud(im,i):
    # The overlaid route uses the game's campus geometry. This is a trailer graphic.
    if i<360 or i>=900:return
    d=ImageDraw.Draw(im,'RGBA')
    seconds=(990-i)/FPS
    stars=sum(i>=x for x in [467,515,555,583,811])
    if stars:
        for j in range(5):
            star(d,1608+j*51,99,24,YELLOW if j<stars else '#5a6170')
    text(d,(1840,159),f'00:{int(seconds):02}.{int(100*seconds)%100:02}',58,PAPER if seconds>8 else '#ff5860','rm',4,'black')
    if i>=864 or 720<=i<804:return
    plan=asset('route')
    path=[(360,27,-49),(470,27,-83),(510,26,-201),(530,26,-235),(555,70,-238),
          (585,142,-238),(638,216,-241),(645,48,-460),(720,103,-463),(804,27,-153),(864,27,-94)]
    x=round(790+np.interp(i,*zip(*[(k,x) for k,x,_ in path]))*2.25)
    y=round(248-np.interp(i,*zip(*[(k,z) for k,_,z in path]))*2.25)
    h=325;w=451
    tile=plan.crop((x-w,y-h,x+w,y+h)).resize((270,192),Image.Resampling.LANCZOS)
    track=ImageDraw.Draw(tile)
    direction=0 if i<528 or i>=804 else math.pi/2
    for size,c in [(19,INK),(14,PAPER)]:
        xy=[(135+size*math.sin(a+direction)*v,96-size*math.cos(a+direction)*v) for a,v in [(0,1.16),(2.46,1),(math.pi,.38),(-2.46,1)]]
        track.polygon(xy,fill=c)
    if stars:
        for j in range(min(4,stars)):
            a=i*.06+j;xx=135+math.cos(a)*30+j*7;yy=140+6*math.sin(a)+j*9
            track.ellipse((xx-5,yy-5,xx+5,yy+5),fill='#ff5961' if (i//6+j)%2 else '#6ebdff',outline=INK)
    left,top=75,785
    d.rectangle((left-5,top-5,left+274,top+204),fill=INK)
    im.paste(tile,(left,top))
    d.rectangle((left,top+194,left+158,top+200),fill=MINT)
    d.rectangle((left+162,top+194,left+269,top+200),fill='#56adff')
    text(d,(left,top-30),'景湖' if 644<i<721 else '翰林路' if 530<i<645 else '南方大道',31,PAPER,'lm',3)


def dialogue(im,frame):
    d=ImageDraw.Draw(im)
    for key,(start,end) in SPEECH.items():
        if not start-.05<=frame/FPS<end+.03:continue
        name,body=LINES[key]
        if key=='post' and frame<941:body='到了。'
        if key=='post' and frame>=941:body='北门，值勤岗。'
        a=font(42).getlength(name);b=font(48).getlength(body)
        x=(W-a-b-36)//2
        text(d,(x,955),name,42,COLORS[name],'lm',5)
        text(d,(x+a+32,953),body,48,'#ffffff','lm',5)
        break


def title(t):
    im=asset('panels').copy()
    # Alternating diagonal shutters let the six print panels snap open.
    if t<13:
        d=ImageDraw.Draw(im)
        for i in range(6):
            a=1-ease((t-(i%3)*2-(i//3)*1.5)/7)
            left=(i%3)*720-104;y=(i//3)*540
            if a>0:d.polygon([(left,y),(left+810*a,y),(left+810*a-142,y+541),(left-142,y+541)],fill=INK)
    u=ease((t-5)/8)
    scale=(.714+.067*math.exp(-max(0,t-13)*.14)+.00029*max(0,t-14))*u
    put(im,asset('logo'),961,486-68*(1-u),scale)
    return im


@lru_cache(None)
def darken():
    x,y=np.linspace(-1,1,W)[None,:],np.linspace(-1,1,H)[:,None]
    alpha=np.clip(.103*(x**2+y**2)+.36*np.maximum(0,(y-.55)/.45)**1.36,0,.64)
    return Image.fromarray(np.uint8(255*alpha))


def striped(img,frame,ink):
    d=ImageDraw.Draw(img,'RGBA')
    for k in range(4):
        x=int(-420+k*123+2780*ease(frame/9))
        w=[56,280,110,18][k]
        d.polygon([(x,0),(x+w,0),(x+w-310,H),(x-310,H)],fill=[INK,INK,ink,PAPER][k])


def paint(img,name,i,j,n):
    u=j/(n-1)
    if name=='title':
        img=title(j)
    elif name in ('rewind','mission','busted'):
        key={'rewind':'tank','mission':'call','busted':'bust'}[name]
        img=crop(art(key),W,H,.50,.5,1.022+.09*u)
        d=ImageDraw.Draw(img,'RGBA')
        if name=='rewind':
            d.rectangle((0,0,W,H),fill=(15,9,29,82))
            put(img,word('30 秒前',205,PAPER,5,14),960,516,1.35-.38*ease(j/6)+.08*u)
            put(img,word('SHUNDE    /    REWIND',52,YELLOW,5,4,'black'),976,710)
        if name=='mission':
            x=round(300*(1-ease(j/5)))
            d.polygon([(0,0),(944-x,0),(608-x,H),(0,H)],fill=(10,17,27,238))
            d.line([(942-x,0),(607-x,H)],fill=MINT,width=14)
            put(img,word('限时任务',70,MINT,6),366-x,317)
            put(img,word('抢救夜宵',145,YELLOW,6),433-x,515)
            put(img,word('30 SEC',89,PAPER,6,5,'black'),410-x,692)
        if name=='busted':
            d.rectangle((0,0,W,H),fill=(36,0,22,61))
            put(img,word('禁驾 30 秒',180,'#ff5054',3,13),963,662,1.4-.46*ease(j/5)+.07*u)
    else:
        if name=='drive' and i<84:
            img=crop(img,W,H,.5,.51,1.02+.1*ease(u))
        if name=='paw':
            zoom=1.04+.25*ease((j-19)/7)+.125*ease((j-53)/6)
            img=crop(img,W,H,.463,.545,zoom)
        if name=='chase' and i>800:
            img=crop(img,W,H,.5,.414,1+.31*u*u)
        img.paste(INK,(0,0,W,H),darken())
        d=ImageDraw.Draw(img,'RGBA')
        if i<84:
            text(d,(90,103),'MGCollege',56,PAPER,'lm',4,'black')
            text(d,(92,164),'顺德校区   /   北门',30,YELLOW,'lm',3)
            for k in range(26):
                amp=5+int(21*abs(math.sin(i*.31+k*.71)*math.cos(k*.37-i*.19)))
                d.line((1576+10*k,119-amp,1576+10*k,119+amp),fill=MINT,width=5)
            text(d,(1827,176),'校卫频道  01',27,PAPER,'rm',3)
        if 180<=i<245:
            put(img,word('顺德 · 马岗',84,PAPER,4),355-445*(1-ease(j/9) if name=='skyline' else 0),716)
            put(img,word('SHUNDE   /   20:30',42,YELLOW,4,4,'black'),369,805)
        if 245<=i<270:
            put(img,word('阿穗',79,YELLOW,5),1426+540*(1-ease(j/6)),584)
        if 720<=i<804 and j>12:
            put(img,word('蛋挞',81,YELLOW,5),251-420*(1-ease((j-12)/6)),214)
            if j>18:put(img,word('目击证人',43,PAPER,5,4),260,305)
        hud(img,i)
    if i<990:
        d=ImageDraw.Draw(img)
        d.rectangle((0,0,W,41),fill='#060811');d.rectangle((0,H-42,W,H),fill='#060811')
    if i in range(105,112) or i in range(899,905):
        flash=(.64 if i<115 else .38)*(1-ease((i-(105 if i<115 else 899))/6))
        img=Image.blend(img,Image.new('RGB',img.size,'#fff5c7'),flash)
    for cut in [150,180,330,360,555,804,990]:
        if cut-4<=i<=cut+5:striped(img,i-cut+4,YELLOW if cut in (330,555,990) else PINK)
    dialogue(img,i)
    if i>=1068:img=Image.blend(img,Image.new('RGB',img.size,'#090d16'),ease((i-1068)/11))
    return img


def edit(check):
    previews=[]
    result=ROOT/'MGCollege-Night-Run.mp4'
    if not check:
        cmd=[*FF,'-f','rawvideo','-pix_fmt','rgb24','-s','1920x1080','-r','24','-i','-','-i',ROOT/'score.wav',
             '-map','0:v','-map','1:a','-c:v','libx264','-preset','fast','-crf','16','-maxrate','15M','-bufsize','24M',
             '-vf','scale=out_color_matrix=bt709','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709',
             '-color_trc','bt709','-c:a','aac','-ar','48000','-b:a','256k','-movflags','+faststart',
             '-metadata','title=MGCollege · 夜宵行动','-metadata','comment=In-engine cinematic trailer. Original score and synthesized dialogue.',result]
        enc=sp.Popen(cmd,stdin=sp.PIPE)
    try:
        for k,(start,name,first,last) in enumerate(PLAN):
            count=(PLAN[k+1][0] if k+1<len(PLAN) else HOLD)-start
            print(start,name,count,flush=True)
            for j,frame in enumerate(media(name,first,last,count)):
                pick=j==int(.56*count)
                if check and not pick:continue
                frame=paint(frame,name,start+j,j,count)
                if pick:previews.append(frame.resize((400,225),Image.Resampling.LANCZOS))
                if not check:enc.stdin.write(frame.tobytes())
    finally:
        if not check:
            enc.stdin.close();assert enc.wait()==0
    grid=Image.new('RGB',(4*400,225*((len(previews)+3)//4)))
    for i,p in enumerate(previews):grid.paste(p,(i%4*400,i//4*225))
    grid.save(ROOT/'storyboard.jpg',quality=96,subsampling=0)


def share():
    target=ROOT/'MGCollege-v1.02-Night-Run.mp4'
    sp.run([*FF,'-i',ROOT/'MGCollege-Night-Run.mp4','-map','0:v:0','-map','0:a:0','-c:v','libx264',
            '-preset','slow','-crf','18','-maxrate','7850k','-bufsize','11500k','-pix_fmt','yuv420p',
            '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','copy',
            '-movflags','+faststart',target],check=True)


if __name__=='__main__':
    if '--share' in sys.argv:
        share()
    else:
        if '--check' not in sys.argv or not (ROOT/'logo.png').exists():artwork()
        if '--art' not in sys.argv:edit('--check' in sys.argv)
