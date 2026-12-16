"""Register the SMU 2019 plan to the local metric survey. Coordinates are source pixels."""
from pathlib import Path
import json
import hashlib
import numpy as np
from PIL import Image

root=Path(__file__).resolve().parents[1]
source=root/'test-output/master-full.jpg'
image=Image.open(source).convert('RGB')
assert image.size==(9627,6996)
campus=json.loads((root/'src/campus.json').read_text(encoding='utf8'))
base={f['id']:np.array(f['ring']) for f in campus['footprints']}
# Outer bounds of the primary amber body, excluding hatch shadows and connectors.
samples=[
    (1234356433,'行政楼',4708,3299,5247,3385),
    (1347352446,'春华堂一栋',4626,2854,4841,2952),
    (1347352454,'春华堂二栋',4238,2729,4485,2833),
    (1347352453,'春华堂三栋',4008,2748,4190,2850),
    (1347352450,'春华堂四栋',4106,3019,4321,3113),
    (1347352448,'春华堂五栋',4408,3033,4623,3127),
    (1580039809,'秋实堂一栋',5122,2827,5410,2936),
    (1580039807,'秋实堂二栋',5340,3009,5551,3109),
    (1580039808,'秋实堂三栋',5621,2986,5873,3083),
    (1580039811,'秋实堂四栋',5816,2710,6021,2806),
    (1580039810,'秋实堂五栋',5523,2706,5772,2810),
    (1234356435,'陶然轩',3293,3144,3634,3439),
    (1347205831,'春草园',3067,3651,3347,3751),
    (1347352436,'公寓 A',3129,3885,3347,3985),
    (1347352437,'公寓 B',2617,3793,2897,3893),
    (1347352438,'春霖园',2617,3561,2835,3661),
    (1347352439,'公寓 C',2269,3458,2487,3558),
    (1347352440,'春晖园',2269,3226,2487,3326),
    (1347352441,'春风园北座',3409,4023,3689,4123),
    (1347352442,'春风园中座',3222,4255,3502,4355),
    (1347352443,'公寓 E',2617,3329,2835,3429),
    (1347352444,'春风园南座',3222,4486,3439,4586),
    (1347453885,'倚水居',3987,4267,4143,4374),
    (1347453886,'倚云居',3975,4559,4214,4661),
    (1580069559,'运动区附楼',2687,1670,2796,1925),
    (22070478,'图书馆',4754,3902,5203,4197),
]
# These centres do not participate in solving the transform.
check={1347352446,1347352450,1580039807,1580039810,1347205831,1347352437,1347352441,1347453885,22070478}
def center(a):
    return (a.min(axis=0)+a.max(axis=0))*.5

def xy(sample):
    return center(np.array(sample[2:]).reshape(2,2))

train=[s for s in samples if s[0] not in check]
local=np.array([[*center(base[s[0]]),1] for s in train])
pixels=np.array([xy(s) for s in train])
transform=np.linalg.lstsq(local,pixels,rcond=None)[0]
inverse=np.linalg.inv(transform[:2])
def project(pt):
    return (np.array(pt)-transform[2])@inverse

print('Projection',transform)
details=[]
for row in samples:
    identity,name,x,y,u,v=row
    original=center(base[identity])
    actual=project(xy(row))
    distance=np.linalg.norm(original-actual)
    xy_bounds=np.array([[x,y],[u,y],[u,v],[x,v]])
    corners=project(xy_bounds)
    size=np.linalg.norm(corners[[1,2]]-corners[[0,1]],axis=1)
    # The roof edge and the wall line can differ. Keep the more detailed OSM perimeter for compound plans.
    adjusted=identity not in (1234356433,22070478,1234356435,1580069559)
    details.append(dict(id=identity,name=name,sourceBox=[x,y,u,v],check=identity in check,
        measuredCenter=actual.round(3).tolist(),originalCenter=original.round(3).tolist(),
        difference=round(float(distance),3),adjusted=adjusted,span=size.round(3).tolist()))
    print(name,actual.round(2),size.round(2),round(distance,2),'check' if identity in check else '')

errors=np.array([d['difference'] for d in details if d['check']])
print('Held-out metric offset',np.median(errors),np.sqrt(np.mean(errors**2)),errors.max())
box=[1250,1220,7370,5900]
# Only crop/resample once. No non-linear correction to make points appear better aligned.
image.crop(box).resize((3672,2808),Image.Resampling.LANCZOS).save(root/'src/official-plan.webp',quality=92,method=5)
data=dict(title='南方医科大学顺德校区总平面规划图',published='2019-05-06',
    page='https://portal.smu.edu.cn/hqbzb/info/1721/16181.htm',
    original='https://portal.smu.edu.cn/__local/7/A3/00/8CE2655DA55AA6A5BB6C602436B_2C24F5FD_5CCBE1.jpg',
    sha256=hashlib.sha256(source.read_bytes()).hexdigest(),pixels=list(image.size),crop=box,
    transform=transform.round(10).tolist(),samples=details,
    stats=dict(count=len(check),controls=len(train),median=round(float(np.median(errors)),2),
        rms=round(float(np.sqrt(np.mean(errors**2))),2),max=round(float(errors.max()),2)))
(root/'src/plan.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
