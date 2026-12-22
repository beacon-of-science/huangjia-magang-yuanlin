from pathlib import Path
import gzip
import numpy as np
from collections import defaultdict

HERE=Path(__file__).resolve().parent
vertices=[]
uv=[]
groups=defaultdict(list)
for line in (HERE/'hm08.obj').read_text().splitlines():
    fields=line.split()
    if not fields: continue
    key,*values=fields
    if key=='v': vertices.append(list(map(float,values)))
    if key=='vt': uv.append(tuple(map(float,values)))
    if key=='g': group=values[0]
    if key=='f': groups[group].append([tuple(int(i)-1 for i in ref.split('/')[:2]) for ref in values])

def target(name):
    a=np.zeros_like(vertices,dtype=float)
    with gzip.open(HERE/'base'/(name+'.gz'),'rt') as f:
        for line in f:
            if line.strip() and not line.startswith('#'):
                i,*xyz=line.split()
                a[int(i)]=xyz
    return a

def human(sex):
    return vertices+target('asian-'+sex+'-young')+target('universal-'+sex+'-young-averagemuscle-averageweight')

def indices(name):return list({i for face in groups[name] for i,j in face})
def center(v,name):return v[indices('joint-l-'+name)].mean(axis=0)

if __name__=='__main__':
    for sex in ['male','female']:
        v=human(sex)
        b=v[indices('body')]
        print(sex, b.max(axis=0))
        for n in ('shoulder','elbow','hand','hand-2','hand-3','eye','upperlid','lowerlid'):
            print(n,center(v,n).round(3))
        eye=center(v,'eye')
        for y in np.arange(-1.6,1.2,.1):
            p=b[(abs(b[:,1]-eye[1]-y)<.06)&(abs(b[:,0])<1)]-eye*[0,1,1]
            if len(p):print(round(y,2),np.round([p[:,0].max(),p[:,2].min(),p[:,2].max(),p[abs(p[:,0]-.32)<.075,2].max(initial=-1)],3))
