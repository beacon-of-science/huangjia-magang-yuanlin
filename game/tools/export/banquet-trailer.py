"""Edit MGCollege v1.02 from the root after running both banquet capture scripts.

Run with Python, Pillow, NumPy and FFmpeg. Set FILM_FONTS to a directory with
Noto Serif SC, Microsoft YaHei and Bahnschrift if not using Windows Fonts.
"""
import json
import os
import subprocess as sp
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

BASE = Path('local/renders/v102')
SCENES = BASE / 'scenes'
PEOPLE = BASE / 'people'
SOUND = Path('src/presentation/audio')
FONT = Path(os.getenv('FILM_FONTS') or Path(os.getenv('WINDIR', '.')) / 'Fonts')
SCENIC = '../media/Shunde-Explorer-Scenic.mp4'
CAMPUS = '../media/Shunde-Explorer-v1.00.mp4'
FF = ['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-y']
W, H, FPS = 1920, 1080, 24
PAPER, GOLD, MINT = '#fffdf3', '#ffda82', '#a6f0dc'
TOUCH = json.loads((SCENES / 'touch.json').read_text(encoding='utf8'))

# Frame-accurate cut points. One beat of the 96 BPM main cue is 15 frames.
CUTS = [
    (0, 'opening', SCENES/'supper/%04d.jpg', 0),
    (90, 'gate', SCENIC, .18), (150, 'run', CAMPUS, 3.17), (180, 'ride', CAMPUS, 12.25),
    (210, 'study', SCENES/'library/%04d.jpg', 0), (270, 'quiz', SCENIC, 10.8),
    (330, 'game', SCENES/'basket/%04d.jpg', 0), (396, 'bridge', SCENIC, 16.9),
    (420, 'sui', PEOPLE/'sui.mp4', .08), (510, 'luo', PEOPLE/'luo.mp4', .2),
    (600, 'journal', SCENIC, 22.7), (660, 'puzzle', SCENES/'supper/%04d.jpg', 0),
    (750, 'choice', SCENIC, 19.67), (840, 'camera', PEOPLE/'sui.mp4', 1.78),
    (900, 'together', SCENIC, 13.72), (975, 'end', SCENIC, 25.57)
]
COUNT = 45 * FPS


def smooth(x):
    x = max(0., min(1., x))
    return x*x*(3-2*x)


@lru_cache(None)
def font(size, face='sans'):
    name = {'serif':'NotoSerifSC-VF.ttf', 'sans':'msyhbd.ttc', 'roman':'bahnschrift.ttf'}[face]
    f = ImageFont.truetype(str(FONT / name), size)
    if face == 'serif':
        f.set_variation_by_axes([770])
    return f


def type_at(draw, x, y, text, size, face='sans', color=PAPER, align='l'):
    draw.text((round(x),round(y)),text,fill=color,font=font(size,face),anchor=align+'m')


def line(draw, x, y, label, span=66):
    draw.line((x,y,x+span,y),fill=GOLD,width=5)
    type_at(draw,x+span+22,y-2,label,32,'sans',GOLD)


@lru_cache(None)
def shade(side):
    x,y = np.linspace(0,1,W),np.linspace(0,1,H)[:,None]
    if side == 'foot':
        a = .87*np.clip((y-.44)/.54,0,1)**1.24*(1-.35*x)
    elif side == 'all':
        a = .61+.23*((x-.5)**2+(y-.5)**2)
    elif side == 'top':
        a = .77-.26*y+.22*(x-.5)**2
    else:
        r = x if side=='left' else 1-x
        a = np.clip(1.03-r*1.65,0,.86)*(.82+.18*y)+.05
    out = Image.new('RGBA',(W,H),(6,35,40,0))
    out.putalpha(Image.fromarray(np.uint8(np.clip(a,0,1)*255)))
    return out


@lru_cache(None)
def screenshot(key):
    return Image.open(SCENES / (key+'.png')).convert('RGB')


@lru_cache(maxsize=22)
def inset(key, width):
    img = screenshot(key)
    return img.resize((width,round(img.height*width/img.width)),Image.Resampling.LANCZOS)


def overlay_ui(img, key, width, cx, cy, elapsed, tap=None):
    panel = inset(key,width)
    x,y = round(cx-width*.5),round(cy-panel.height*.5+92*(1-smooth(elapsed/9)))
    radius = 15
    draw = ImageDraw.Draw(img,'RGBA')
    for i in range(4,24,4):
        draw.rounded_rectangle((x-i,y+9-i,x+width+i,y+panel.height+9+i),radius+i,fill=(0,8,10,12))
    mask = Image.new('L',panel.size)
    ImageDraw.Draw(mask).rounded_rectangle((0,0,width-1,panel.height-1),radius,fill=255)
    img.paste(panel,(x,y),mask)
    if tap is None or tap<0 or tap>=10:
        return
    a,b = TOUCH[key]
    a,b = round(x+a*width),round(y+b*panel.height)
    r=round(13+39*smooth(tap/10))
    draw.ellipse((a-r,b-r,a+r,b+r),fill=(248,149,46,60),outline=(226,113,27,230),width=4)
    draw.ellipse((a-10,b-10,a+10,b+10),fill=(255,182,60,230),outline='white',width=2)


def audio():
    rate = 48000
    mix = np.zeros((45*rate,2),np.float32)
    def cue(key, at, db, start=0, duration=None, fade_in=.005, fade_out=.04):
        file = SOUND / (f'mp3/{key}.mp3' if key[0].isdigit() else f'sfx/{key}.wav')
        frames = sp.check_output([*FF,'-ss',str(start),'-i',file,'-f','f32le','-ar',str(rate),'-ac','2','-'])
        src = np.frombuffer(frames,dtype='<f4').reshape(-1,2)
        offset = round(at*rate)
        src = src[:min(len(mix)-offset,round((duration or 45)*rate))]
        t = np.arange(len(src))/rate
        env = np.clip(np.minimum(t/fade_in,(len(src)/rate-t)/fade_out),0,1)
        if key[0].isdigit():
            for first,last in [(0,3.16),(37.48,40.86)]:
                duck = np.clip(np.minimum((t+at-first+.17)/.17,(last+.35-at-t)/.35),0,1)
                env *= 1-duck*.68
        mix[offset:offset+len(src)] += src*(env*10**(db/20))[:,None]
    cue('05_timer',0,-2,0,3.75,.06,.45)
    cue('chairs',.25,-1)
    cue('02_noodles',3.75,-1,10,30.15,.03,.42)
    cue('05_timer',33.62,0,19.87,11.38,.36,1.23)
    for at in [8.75,11.25,25,27.5]:
        cue('page',at,-9)
    cue('photo',12.80,-6)
    for i in range(5):
        cue('seat',(675+i*15)/FPS,-11)
    cue('meal',31.25,-4)
    cue('page',34.92,-6)
    cue('six',37.50,-1)
    cue('photo',40.79,-7)
    path=BASE/'mix.wav'
    sp.run([*FF,'-f','f32le','-ar',str(rate),'-ac','2','-i','-',
            '-af','loudnorm=I=-15.5:TP=-1.6:LRA=9,aresample=48000','-c:a','pcm_s24le',path],input=mix.tobytes(),check=True)
    return path


def footage(src, start, n, name):
    command=[*FF,'-threads','3']
    if str(src).endswith('jpg'):
        command += ['-framerate',str(FPS)]
    else:
        command += ['-ss',str(start)]
    vf=['fps=24']
    if name=='camera':
        vf += ['crop=1008:567:iw*0.44-504:ih*.018']
    vf += ['scale=1920:1080:flags=lanczos','eq=saturation=1.07:contrast=1.03']
    if name in ['study','quiz','journal','puzzle','choice','together']:
        vf += ['gblur=sigma=8']
    cmd=[*command,'-i',src,'-vf',','.join(vf),'-frames:v',str(n),'-f','rawvideo','-pix_fmt','rgb24','-']
    with sp.Popen(cmd,stdout=sp.PIPE) as proc:
        for i in range(n):
            data=proc.stdout.read(W*H*3)
            if len(data)!=W*H*3:
                raise RuntimeError(f'{name} ended on frame {i} of {n}')
            yield Image.frombytes('RGB',(W,H),data)
        if proc.wait():
            raise RuntimeError(name)


def vignette(img,side):
    layer=shade(side)
    img.paste(layer,(0,0),layer)


def label(img,x,y,kicker,body,t,sz=76):
    shift=round(48*(1-smooth(t/11)))
    draw=ImageDraw.Draw(img)
    line(draw,x,y+shift,kicker)
    for i,txt in enumerate(body):
        type_at(draw,x,y+shift+96+i*round(sz*1.36),txt,sz,'serif')


def paint(img,i,name,t):
    draw=ImageDraw.Draw(img)
    if name=='opening':
        vignette(img,'all')
        for x,sx in [(85,1),(W-85,-1)]:
            for y,sy in [(75,1),(H-75,-1)]:
                draw.line([(x+sx*72,y),(x,y),(x,y+sy*72)],fill=PAPER,width=4)
        draw.ellipse((145,126,167,148),fill='#fa7753')
        type_at(draw,187,134,'REC     20:45',35,'roman')
        type_at(draw,1778,134,'如意坊二楼',33,'sans',PAPER,'r')
        type_at(draw,960,421,'明明来了六个人，',80,'serif',PAPER,'m')
        if t>=25:
            type_at(draw,960,562+32*(1-smooth((t-25)/9)),'怎么只有五声椅脚？',97,'serif',GOLD,'m')
        for k in range(6):
            x=810+k*60
            color=GOLD if k<5 and t>=10+k*12 else '#9eafac'
            draw.line((x,770,x,808),fill=color,width=7)
        type_at(draw,146,939,'MGCollege   •   v1.02',34,'roman')
    elif name=='gate':
        vignette(img,'foot');label(img,120,802,'MGCollege   /   v1.02',['南方医科大学 · 顺德校区'],t,73)
    elif name in ['study','quiz']:
        vignette(img,'left')
        if name=='study':
            label(img,120,414,'图书馆    /    医学题库',['上次那道错题，','还记得吗？'],t,76)
            overlay_ui(img,'deck' if t<40 else 'retry',863,1373,540,t,t-31 if t<40 else t-51)
        else:
            label(img,120,414,'解剖学    /    错题重练',['这一次，','轮到你选。'],t,80)
            overlay_ui(img,'question' if t<37 else 'answer',1000,1314,540,t,t-28 if t<37 else None)
    elif name=='game':
        vignette(img,'right');label(img,1210,783,'综合馆    /    篮球单挑',['谁赢，谁挑夜宵。'],t,69)
    elif name=='sui':
        vignette(img,'right');label(img,1180,410,'毕业册摄影    /    谭穗',['阿穗'],t,105)
        type_at(draw,1180,657,'「你哋唔使等我，食先啦。」',42)
    elif name=='luo':
        vignette(img,'left');label(img,115,406,'校园广播剪辑    /    骆子言',['阿洛'],t,105)
        type_at(draw,118,650,'想录下六个人一起拉椅子的声音。',40)
    elif name=='journal':
        vignette(img,'left');label(img,110,408,'校园日记    /    三场饭局',['今晚，','赴哪一桌？'],t,80)
        overlay_ui(img,'invites',1110,1260,540,t,t-51)
    elif name=='puzzle':
        vignette(img,'all')
        key='seat'+str(t//15)
        overlay_ui(img,key,1510,960,540,t,t%15-6)
    elif name=='choice':
        vignette(img,'all');type_at(draw,960,144,'这回，谁来按快门？',76,'serif',PAPER,'m')
        overlay_ui(img,'choice',1490,960,614,t,t-80)
    elif name=='camera':
        vignette(img,'right');label(img,1190,382,'毕业册    /    掌镜人',['可合照里，','又少了她。'],t,83)
    elif name=='together':
        vignette(img,'top')
        type_at(draw,960,306,'「今次我都坐低。」',86,'serif',PAPER,'m')
        group=screenshot('choice')
        for k in range(6):
            # Enlarge the actual in-game cast, with the photographer arriving last.
            j=[0,1,2,3,5,4][k]
            cx=round(group.width*(.239+j*.1045))
            face=group.crop((cx-79,208,cx+79,366)).resize((181,181),Image.Resampling.LANCZOS)
            mask=Image.new('L',face.size);ImageDraw.Draw(mask).ellipse((2,2,179,179),fill=255)
            x=410+220*k
            draw.ellipse((x-92,490,x+92,674),outline=GOLD if k==5 else PAPER,width=3)
            if t>=4+12*k:
                y=round(492+12*(1-smooth((t-4-12*k)/5)))
                img.paste(face,(x-90,y),mask)
            type_at(draw,x,744,['陈宇航','阿岑','梁嘉文','阿洛','你','阿穗'][k],38,'sans',GOLD if k==5 else PAPER,'m')
    elif name=='end':
        vignette(img,'left')
        line(draw,132,315,'皇家马岗园林    /    v1.02',92)
        type_at(draw,120,486+30*(1-smooth(t/16)),'第六张凳子',156,'serif')
        type_at(draw,135,651,'MGCollege',72,'roman',GOLD)
        if t>=15:
            type_at(draw,135,794+25*(1-smooth((t-15)/8)),'打开校园日记，去赴约。',49)
    if 70<=i<=75 or 975<=i<=981:
        glow=.88*(1-smooth((i-(70 if i<100 else 975))/6))
        img=Image.blend(img,Image.new('RGB',img.size,'#fffbea'),glow)
    if i>=COUNT-10:
        img=Image.blend(img,Image.new('RGB',img.size,'#051919'),smooth((i-COUNT+10)/9))
    return img


def edit(review):
    rows=[]
    if not review:
        target=BASE/'MGCollege-v1.02.mp4'
        mix=audio()
        cmd=[*FF,'-f','rawvideo','-pix_fmt','rgb24','-s','1920x1080','-r','24','-i','-',
             '-i',mix,'-map','0:v','-map','1:a','-c:v','libx264','-crf','16','-maxrate','12M',
             '-bufsize','24M','-preset','fast','-pix_fmt','yuv420p','-vf','scale=out_color_matrix=bt709',
             '-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',
             '-c:a','aac','-b:a','224k','-movflags','+faststart','-metadata','title=MGCollege v1.02 · 第六张凳子',target]
        enc=sp.Popen(cmd,stdin=sp.PIPE)
    try:
        for num,(start,name,path,seek) in enumerate(CUTS):
            length=(CUTS[num+1][0] if num+1<len(CUTS) else COUNT)-start
            print(name,length,flush=True)
            for t,img in enumerate(footage(path,seek,length,name)):
                sample=t in [int(length*.32),int(length*.85)]
                if review and not sample:
                    continue
                img=paint(img,start+t,name,t)
                if name=='end' and t==50:
                    img.save(BASE/'cover.webp',quality=94,method=5)
                if not review:
                    enc.stdin.write(img.tobytes())
                if sample:
                    rows.append(img.resize((432,243),Image.Resampling.LANCZOS))
    finally:
        if not review:
            enc.stdin.close()
            assert enc.wait()==0
    out=Image.new('RGB',(432*4,243*((len(rows)+3)//4)))
    for k,frame in enumerate(rows):
        out.paste(frame,(k%4*432,k//4*243))
    out.save(BASE/'cut.jpg',quality=94)


if __name__=='__main__':
    edit('--review' in sys.argv)
