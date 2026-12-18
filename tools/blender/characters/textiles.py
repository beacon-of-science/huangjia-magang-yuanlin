from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

folder=Path(__file__).resolve().parents[3]/'src/actors/assets/textiles'
folder.mkdir(exist_ok=True)
rng=np.random.default_rng(3318)
for name in ('fabric','hair','skin','fur','wool','denim'):
    n=512
    y,x=np.mgrid[:n,:n]
    noise=rng.standard_normal((n,n))
    if name=='fabric': a=np.sin(x*np.pi/2)*np.cos(y*np.pi/2)+noise*.26
    elif name=='denim': a=np.sin((x+2*y)*np.pi/4)+noise*.52
    elif name=='skin':a=.105*noise+gaussian_filter(noise,6,mode='wrap')*1.3
    elif name=='wool':a=gaussian_filter(noise,2,mode='wrap')*6+.22*noise
    else:a=gaussian_filter(noise,(12 if name=='hair' else 4,.65),mode='wrap')*6
    dy,dx=np.gradient(a)
    def save(kind,r,g,b):
        im=Image.fromarray(np.stack(np.broadcast_arrays(r,g,b),axis=-1).clip(0,255).astype('uint8'))
        im.save(folder/(name+'-'+kind+'.webp'),quality=90)
    save('base',239+a*13,238+a*13,237+a*13)
    save('orm',241+a*12,222+a*19,0)
    save('normal',128-32*dx,128+32*dy,249-4*(dx**2+dy**2))
