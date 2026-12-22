"""Original 96 BPM electro-funk cue, foley and two-way radio mix for Night Run."""
from pathlib import Path
import argparse
import json
import subprocess as sp
import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d

OUT = Path('local/renders/night-run')
TRAILER = Path('../media/MGCollege-v1.02-Night-Run.mp4')
VOICE = Path('art/audio/night-run-dialogue.flac')
# Preserve the subtitle windows of the 24 fps cut, including the split at frame 941.
CAPTIONS = {
    'report': (.31, 3.51), 'tank': (3.57, 4.396), 'invite': (7.54, 10.196),
    'clock': (10.13, 11.235), 'shortcut': (11.42, 13.677), 'warning': (20.1, 22.203),
    'backup': (27.66, 29.915), 'cat': (29.98, 31.563), 'paw': (31.73, 33.27),
    'where': (36.1, 37.799), 'post': (37.97, 40.711), 'food': (43.03, 44.266),
}
RATE, FRAMES = 48000, 1080
B = 60 / 96
rng = np.random.default_rng(29)
music, fx, speech = [np.zeros((RATE * 45, 2), dtype=np.float32) for _ in range(3)]
timeline = np.arange(len(music)) / RATE
duck = np.ones(len(music))
tau = 2 * np.pi


def seconds(d):
    return np.arange(round(d * RATE)) / RATE


def envelope(t, a=.006, r=.04):
    return np.minimum(np.clip(t/a, 0, 1), np.clip((t[-1]-t)/r, 0, 1))


def osc(hz):
    return tau * np.cumsum(hz) / RATE


def filt(x, hz, mode='lowpass', order=2):
    return signal.sosfilt(signal.butter(order, hz, btype=mode, fs=RATE, output='sos'), x)


def hiss(t, lo, hi):
    return filt(rng.normal(size=len(t)), [lo,hi], 'bandpass')


def put(bus, at, x, gain, pan=0):
    start = round(at*RATE)
    n = min(len(x), len(bus)-start)
    if n <= 0:
        return
    for k, direction in enumerate([-1,1]):
        lr = np.sqrt(1+direction*np.clip(pan,-.96,.96))
        bus[start:start+n,k] += ((x*lr)[:n]*gain)


def boom(at, volume=1):
    t = seconds(1.5)
    p = osc(29+90*np.exp(-t*17))
    x = (np.sin(p)+.34*np.sin(2*p))*np.exp(-t*4)+hiss(t,90,560)*np.exp(-t*3)*2
    put(fx,at,x*envelope(t,.004,.14),volume*.39)


def noise_hit(at, duration, pitch, vol):
    t=seconds(duration)
    put(fx,at,hiss(t,*pitch)*np.exp(-t*6/duration)*envelope(t,.002,.01),vol)


def sweep(cut, duration=.35, strength=1):
    t=seconds(duration);u=t/duration
    air=hiss(t,250,3900)*np.exp(-((u-.72)/.19)**2)
    fall=np.sin(osc(580*np.exp(-3*u)+40))*.16
    put(fx,cut-duration*.72,(air+fall)*strength*envelope(t,.05,.09),.225,1.7*u-.85)


def tone(at, hz, d, gain, pan=0):
    t=seconds(d)
    put(fx,at,np.sin(tau*t*hz)*envelope(t,.005,.014),gain,pan)


def motor(start, duration, low, high, vol, side=0):
    t=seconds(duration);u=t/duration
    rev=np.interp(u,[0,.31,.352,.66,.688,1],[.02,.70,.42,1,.54,.89])
    p=osc(low+(high-low)*rev+np.sin(t*11)*2+np.sin(36*t)*1.4)
    dry=sum(np.sin(p*k+.5*k)*g for k,g in [(1,.7),(2,.34),(3,.28),(4,.28),(5,.19),(7,.1),(9,.07),(12,.045)])
    v=np.tanh(1.5*dry+hiss(t,170,1250)*1.12)+.48*hiss(t,700,6300)*(.45+rev)
    put(fx,start,v*envelope(t,.15,.29)*(.58+.54*rev),vol,side*np.sin(np.pi*(u-.5)))


def wheels(at,d):
    t=seconds(d);p=osc(720+238*np.sin(np.pi*t/d)+38*np.sin(64*t)+18*np.sin(82*t))
    put(fx,at,(np.sin(p)+.28*np.sin(2*p)+2.2*hiss(t,720,1630))*envelope(t,.07,.28),.047,.42)


def siren(at,d):
    t=seconds(d);ph=osc(785+283*np.sin(tau*(.83*t+.055*t**2)))
    put(fx,at,(np.sin(ph)+.27*np.sin(2*ph))*envelope(t,.25,.44),.034,.68*np.sin(t*1.8))


def footfalls(at, count):
    for j in range(count):
        t=seconds(.17);a=at+j*.159
        x=(np.sin(osc(65+103*np.exp(-t*61)))+hiss(t,62,480)*5+hiss(t,1550,5100)*.65)
        put(fx,a,x*envelope(t,.002,.02)*np.exp(-t*32),.12 if j%2 else .086,(-1)**j*.22)


def radio(at):
    noise_hit(at,.105,(420,4800),.125)
    tone(at+.012,960,.04,.047);tone(at+.064,1240,.037,.036)


def dialogue(path):
    samples = sp.check_output(['ffmpeg', '-v', 'error', '-i', path, '-ar', str(RATE),
                               '-ac', '1', '-f', 'f32le', '-'])
    track = np.frombuffer(samples, '<f4')
    if len(track) != len(music) or not np.isfinite(track).all():
        raise ValueError('Expected a 45 second dialogue stem')
    last = 0
    for key, (start, end) in CAPTIONS.items():
        # The first call's subtitle overlaps the countdown by two frames.
        first, last = max(last, round(start * RATE)), round(end * RATE)
        data = track[first:last]
        active = np.flatnonzero(abs(data) > .004)
        if not active.size or active[0] < .004 * RATE or active[-1] > len(data) - .004 * RATE:
            raise ValueError(f'Check voice against subtitle bounds: {key}')
        at, stop = (first + active[0]) / RATE, (first + active[-1]) / RATE
        dispatch = key in {'report', 'tank', 'warning', 'backup', 'cat', 'paw'}
        v = filt(data, [135, 7350] if dispatch else [78, 10200], 'bandpass')
        # Ride the louder syllables gently, ignoring pauses when matching levels.
        rms = np.sqrt(np.maximum(0, uniform_filter1d(v * v, round(.065 * RATE))))
        voiced = rms > rms.max() * .075
        v /= np.maximum(1, rms / np.percentile(rms[voiced], 65)) ** .55
        target = {'tank': .136, 'warning': .157, 'backup': .161, 'paw': .128,
                  'post': .128, 'food': .133}.get(key, .142)
        v *= target / np.sqrt(np.mean(v[voiced] ** 2))
        v *= envelope(np.arange(len(v)) / RATE, .003, .004)
        put(speech, first / RATE, v, 1)
        if key in {'report', 'warning', 'backup'}:
            radio(at - .155)
        # Let the cannon, response trill and braking transients recover immediately.
        release = .055 if key in {'tank', 'paw', 'where', 'post'} else .23
        lo, hi = round((at - .13) * RATE), round((stop + release) * RATE)
        env = envelope(timeline[lo:hi] - timeline[lo], .115, release)
        duck[lo:hi] = np.minimum(duck[lo:hi], 1 - .61 * env)
        print(f'{key:10} {at:6.3f} .. {stop:6.3f}')


def percussion():
    t=seconds(.44)
    kick=(np.sin(osc(49+144*np.exp(-t*37)+550*np.exp(-t*270)))*np.exp(-10*t)+.22*hiss(t,800,6500)*np.exp(-124*t))*envelope(t,.0008,.032)
    snare=(hiss(t,1200,11300)*.8+np.sin(osc(177+163*np.exp(-t*37)))*.56)*np.exp(-17*t)
    for n in (0,510,1120):
        snare[n:]+=hiss(t[n:],800,3200)*1.22*np.exp(-31*t[:len(t)-n])
    closed=hiss(t,6900,15400)*np.exp(-72*t)
    opened=hiss(t,5700,12300)*np.exp(-10*t)
    for bar in range(18):
        start=bar*4*B
        if bar in [0,1,3,4,5,12,15,16]:
            continue
        for b in ([0,.75,2,2.5,3.75] if bar%2==0 else [0,1.5,2.25,2.75]):
            put(music,start+b*B,kick,.46)
        for b in (1,3):
            put(music,start+b*B,snare,.24)
            put(music,start+b*B+.096,snare,.041,.6)
        for j in range(16):
            if j%2 and j not in (7,13,15):
                continue
            put(music,start+B*j/4,closed,[.082,.034,.121,.047][j%4],.28*(-1)**(j//2))
        put(music,start+B*3.5,opened,.068,-.23)
    for at in [4.375,6.25,12.5,13.125,13.75,14.375,14.6875,14.844,30,37.5,41.25]:
        put(music,at,kick,.42)
    for at in (4.375,7.5,15,22.5,33.75,41.25):
        t=seconds(1.2)
        put(music,at,hiss(t,5800,12800)*np.exp(-4*t),.081,.32)


def hz(note):
    return 440*2**((note-69)/12)


def synth(at,note,d,kind,vol,pan=0):
    t=seconds(d);f=hz(note);env=envelope(t,.012,.034 if d<.5 else .114)
    if kind=='bass':
        p=osc(f*(1+.52*np.exp(-t*60)))
        x=np.tanh(1.6*np.sin(p)+.62*np.sin(2*p)+.27*np.sin(3*p)+.22*np.sin(4*p))
        x*=.84+.16*np.exp(-t*9)
    elif kind=='keys':
        p=tau*f*t
        x=(np.sin(p+1.6*np.sin(p*2.003)*np.exp(-t*9))+.46*np.sin(.996*p)+.32*np.sin(p*1.501))*np.exp(-3.5*t)
    else:
        p=osc(f*(1+.0048*np.sin(t*32)+.09*np.exp(-t*38)))
        x=(np.sin(p)+.33*np.sin(2.001*p)+.21*np.sin(3*p)+.12*np.sin(4*p)+.35*np.sin(p*.994))
    put(music,at,x*env,vol,pan)
    if kind!='bass':
        for k in range(1,4):
            put(music,at+B*.75*k,x*env*.29**k,vol,(-1)**k*.49)


def motif():
    for bar in range(18):
        start=bar*B*4;root=[29,25,27,24][(bar-6)%4]
        if bar in (0,1,3,4,5,12,15,16):
            continue
        for b,d,interval in [(0,.68,0),(.77,.23,12),(1.45,.46,0),(2,.39,7),(2.5,.70,0),(3.44,.41,10)]:
            synth(start+b*B,root+interval,B*d,'bass',.216)
        chord={29:[65,68,72,75],25:[65,68,72,77],27:[63,67,70,75],24:[64,67,70,73]}[root]
        for b in (.48,1.72,2.97):
            for j,note in enumerate(chord):
                synth(start+B*b+.006*j,note,.22,'keys',.052,.18*(j-1))
        if bar in (6,8,10,13,14,17):
            for b,note,d in [(0,77,.46),(.72,80,.29),(1,84,.65),(2,82,.24),(2.5,80,.4),(3.22,77,.36)]:
                if bar==13 and b<2:continue
                synth(start+B*b,note-(5 if bar in (8,14) else 0),d*B,'lead',.062,-.16)
    for bar in (0,1,3,4,5,15,16):
        root=29 if bar%2 else 25
        synth(bar*2.5,root,2.19,'bass',.081)
        for j,note in enumerate([root+24,root+31,root+39,root+46,root+43]):
            synth(bar*2.5+B*[0,.75,1.5,2.5,3][j],note,.72,'keys',.067,.31*(-1)**j)
    for off in (0,7,12,15,19):
        synth(41.25,41+off,1.32,'lead',.056)


def mix(source, destination):
    dialogue(source)
    percussion();motif()
    motor(.04,2.23,55,135,.12,.5);motor(3.67,2.59,34,70,.135,-.38)
    for i in range(15):noise_hit(3.81+.152*i,.15,(220,2060),.21)
    for point in [1.84,3.5,6.25,7.5,10,13.75,15,16.25,17.5,19.38,21.25,23.12,24.38,26.87,33.75,37.5,41.25]:
        sweep(point,.43 if point%2 else .3,.91)
    for point in [4.375,7.5,13.75,15.,23.125,33.75,37.5,40.625,41.25]:
        boom(point,.93)
    noise_hit(4.38,1.42,(270,8000),.43)
    for i in range(40):noise_hit(4.49+rng.uniform(0,.94),.054,(1600,7400),.085)
    for i in range(2):
        tone(7.21+i*.112,890+590*i,.095,.087)
    t=seconds(.76);put(fx,6.32,np.sin(osc(280+1650*t))*.31*hiss(t,275,2950)*envelope(t,.21,.11),.57)
    footfalls(15.062,8);motor(16.28,1.21,87,148,.067,-.51);motor(17.46,1.87,73,185,.096,.71)
    motor(19.15,4.41,57,171,.163,-.66);wheels(21.35,1.05);motor(23,1.46,42,79,.165,-.45)
    siren(21.61,5.71);footfalls(24.32,17)
    for j in range(3):
        noise_hit(28.12+j*.14,1.31,(240,4700),.175);noise_hit(28.18+j*.33,1.29,(70,260),.4)
    for j in range(6):tone(28.33+j*.187,400+rng.uniform(80,530),.069,.022,.46*(-1)**j)
    # A two-note trill voiced with the game's feline sound contour.
    t=seconds(.47);p=osc(np.interp(t,[0,.13,.22,.46],[538,790,774,396]))
    put(fx,33.174,(np.sin(p)+.27*np.sin(2*p)+.13*np.sin(3*p))*envelope(t,.058,.16),.087,-.16)
    footfalls(33.745,20);siren(33.82,3.71);wheels(36.94,.59)
    noise_hit(37.55,.41,(500,4000),.15);tone(40.67,237,.19,.107);tone(40.9,159,.32,.137)
    noise_hit(37.475,.11,(560,6300),.4);noise_hit(37.575,.135,(1030,7700),.32)
    for point in (11.23,18.75,22.5,26.25,33.75,36.25,37.5):
        tone(point,1450,.035,.063);tone(point+.04,1100,.045,.042)
    # Pump the score around dialogue and leave a quiet beat for the handshake.
    space=np.interp(timeline,[0,4.22,4.37,6.2,6.33,7.45,7.54,14.2,15,28,29.96,30.02,33.54,33.75,37.44,37.56,40.58,41.25,45],
                    [.57,.58,1,.9,.16,.16,.75,.92,1,.93,.78,.06,.06,1,1,.075,.07,1,1])
    bed=music*(space*duck)[:,None]+fx*(.25+.75*duck)[:,None]
    mix=(np.tanh(bed*1.36)+speech*1.36)*envelope(timeline,.016,.47)[:,None]
    sp.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','2','-i','-',
            '-af','loudnorm=I=-14.6:TP=-1.7:LRA=8,aresample=48000','-c:a','pcm_s24le',destination],
           input=mix.astype('<f4').tobytes(),check=True)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dialogue', type=Path, default=VOICE)
    parser.add_argument('--redub', action='store_true', help='Reuse the published H.264 pictures and subtitles')
    args = parser.parse_args()
    folder = OUT / 'redub' if args.redub else OUT
    folder.mkdir(parents=True, exist_ok=True)
    mix(args.dialogue, folder / 'score.wav')
    if args.redub:
        sp.run(['ffmpeg', '-v', 'error', '-y', '-i', TRAILER, '-i', folder / 'score.wav',
                '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k',
                '-ar', str(RATE), '-movflags', '+faststart', folder / TRAILER.name], check=True)
    else:
        (OUT / 'speech.json').write_text(json.dumps(CAPTIONS, indent=2), encoding='utf8')
