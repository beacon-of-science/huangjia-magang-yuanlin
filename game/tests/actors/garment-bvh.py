"""Run from garment-fit.mjs with Blender's triangle BVH."""
import base64, json, hashlib
from pathlib import Path
from itertools import combinations
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def array(raw,dtype):return np.frombuffer(base64.b64decode(raw),dtype).reshape((-1,3))
directions=[Vector(v).normalized() for v in [(0,.1,-1),(.65,.15,-1),(-.65,.15,-1),(0,.1,1),(.85,.2,1),(-.85,.2,1)]]
report={'model':hashlib.sha256(Path('src/actors/assets/hero-toon.glb').read_bytes()).hexdigest(),'frames':{}}
for path in json.loads(Path('local/test-output/garment-bvh/inputs.json').read_text()):
    meshes={}
    for m in json.loads(Path(path).read_text()):
        v=array(m['p'],'<f4');tri=array(m['ix'],'<u4')
        assert np.isfinite(v).all() and tri.max()<len(v)
        meshes[m['name']]=(BVHTree.FromPolygons(v.tolist(),tri.tolist(),all_triangles=True),v,tri)
    results=[]
    for a,b in combinations(meshes,2):
        tree,v,tri=meshes[a];pairs=tree.overlap(meshes[b][0])
        if not pairs:continue
        # A ray from a sampled triangle estimates exposure, not severity.
        samples=pairs[::max(1,len(pairs)//32)][:32];visible=0
        for i,_ in samples:
            pt=Vector(v[tri[i]].mean(axis=0))
            for direction in directions:
                p=pt+direction*.0015
                if not any(t.ray_cast(p,direction)[0] is not None for t,_,_ in meshes.values()):
                    visible+=1;break
        results.append({'pair':[a,b],'trianglePairs':len(pairs),'samples':len(samples),'exposed':visible})
    report['frames'][Path(path).stem]=results
Path('local/renders/sculpt/fit/bvh.json').write_text(json.dumps(report,indent=2))
print(len(report['frames']),'posed BVH snapshots')
