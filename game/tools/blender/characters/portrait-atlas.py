"""Bake the supplied design sheet into cylindrical head UV islands, with guard bands."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter,distance_transform_edt,map_coordinates
root=Path(__file__).resolve().parents[3]
board=Image.open(root/'art/characters/references/TOON.png').convert('RGB')
assert board.size==(1536,1024)
def ramp(x,a,b):
    v=np.clip((x-a)/(b-a),0,1);return v*v*(3-2*v)
def mix(x,y,f):return x+(y-x)*f[...,None]
for f in (False,True):
    x0,y0=(475,707) if f else (477,232)
    # Remove the old hairline from the skin island, including the central wisp.
    im=board.crop((x0-128,y0-190,x0+128,y0+166));src=np.asarray(im).astype(float)
    y,x=np.mgrid[-190:166,-128:128]
    mask=Image.new('L',im.size,0);draw=ImageDraw.Draw(mask)
    outline=[(-12,-103),(23,-99),(47,-75),(61,-42),(69,-19),(75,8),(78,37),(74,63),(65,83),(54,100),(29,121),(14,129),(-9,131),(-30,122),(-49,108),(-68,87),(-80,64),(-79,37),(-72,6),(-65,-29),(-48,-75)] if f else [(-37,-75),(5,-84),(44,-68),(65,-36),(75,-17),(81,5),(79,45),(70,78),(57,103),(32,125),(15,137),(-14,137),(-34,126),(-62,105),(-75,85),(-84,50),(-85,19),(-77,-21),(-67,-44)]
    draw.polygon([(128+x,190+y) for x,y in outline],fill=255)
    valid=np.asarray(mask)>0
    if not f:valid&=~((y< -12)&(abs(x-4)<13))
    valid&=~((y< -40)&(src[:,:,0]<145))
    dist,nearest=distance_transform_edt(~valid,return_indices=True)
    clean=src[tuple(nearest)]
    clean=mix(clean,gaussian_filter(clean,(6,6,0)),ramp(dist,0,7))
    tone=np.array([251,186,153] if f else [244,174,137])
    clean=mix(clean,tone,np.maximum(ramp(dist,0,12),ramp(abs(x),67,94)*ramp(110-y,0,27)))
    # Brows, the globe, eyelids and the mouth seam now have moving geometry.
    clean=mix(clean,(clean+tone)*.5,ramp(abs(x),54,84)*.36)
    browEdge=-38-5*ramp(abs(x),7,42)+5*ramp(abs(x),43,71)
    temple=mix(np.broadcast_to(tone,clean.shape),np.array([255,206,173]),.75*(1-ramp(abs(x),8,72)))
    clean=mix(clean,temple,ramp(browEdge-y,-2,10))
    if not f:clean=mix(clean,temple,(1-ramp(abs(x-3),8,16))*ramp(-y,8,24))
    clean=mix(clean,tone,ramp(abs(x),62,79)*ramp(y,8,28))
    if not f:
        arch=-33-3*np.sin((np.abs(x)-21)*.067)+.07*(abs(x)-39)
        clean=mix(clean,temple,ramp(arch-y,-1,2))
        clean=mix(clean,temple,(1-ramp(abs(x-1),10,14))*ramp(-y,5,19))
        clean=mix(clean,clean[:,::-1].copy(),ramp(x,4,17)*ramp(-y,14,26))
    clean=mix(clean,tone,ramp(abs(x),56,72)*ramp(y,35,64))
    clean=mix(clean,tone,ramp(y,114,137)*ramp(abs(x),10,36))
    orbital=ramp(abs(x),6,16)*(1-ramp(abs(x),71,88))*ramp(y,-64,-46)*(1-ramp(y,15,29))
    skin=mix(temple,tone,.48*np.exp(-((y+4)/21)**2))
    clean=mix(clean,skin,orbital)
    clean=mix(clean,tone,ramp(y,62,74)*(1-ramp(y,91,104))*(1-ramp(abs(x),34,45)))
    atlas=Image.fromarray(np.clip(clean,0,255).astype('uint8')).resize((512,712),Image.Resampling.LANCZOS)
    atlas.save(root/('src/actors/assets/textiles/portrait-'+('F' if f else 'M')+'.png'))
