'''Reweight the front hem and proximal denim only. No scene or asset is saved in place.'''
import hashlib
import json
from pathlib import Path
import struct

PARTS = ('StudentM','StudentF','JeansM','JeansF')


def smooth(x, low, high):
    t = min(1., max(0., (x-low)/(high-low)))
    return t*t*(3-2*t)


def transfer(part, bone, height, front, x, rear_only=False):
    # Limit the rear adjustment to the pocket panels and fade it before the side seam.
    if part.startswith('Jeans') and bone in ('LThigh','RThigh') and front<0:
        return .30 * smooth(-front,.020,.085) * smooth(height,.720,.860) * (1-smooth(abs(x),.140,.160))
    if rear_only:
        return 0.
    if part.startswith('Student') and bone=='Hem':
        return .9 * (1-smooth(height,.935,1.045)) * smooth(front,0.,.070)
    if part.startswith('Jeans') and bone in ('LThigh','RThigh'):
        return .50 * smooth(height,.720,.860) * smooth(front,.010,.075)
    return 0.


def apply_blender(obj):
    '''Call once after building each named garment, before export. No bpy context changes.'''
    version = int(obj.get('student_waist_fit',0))
    if obj.name not in PARTS or version>=2:
        return 0
    groups = obj.vertex_groups
    pelvis = groups['Pelvis']
    changed = 0
    for v in obj.data.vertices:
        moved = 0.
        for i,w in [(g.group,g.weight) for g in v.groups]:
            # Student Blender coordinates use +Y forward and +Z up.
            take = w*transfer(obj.name,groups[i].name,v.co.z,v.co.y,v.co.x,version==1)
            if take>1e-8:
                groups[i].add([v.index],w-take,'REPLACE')
                moved += take
        if moved:
            pelvis.add([v.index],moved,'ADD')
            changed += 1
    obj['student_waist_fit'] = 2
    return changed


def patch_glb(source):
    # The target GLB uses separate, dense joint/weight buffer views. Refuse shared accessors.
    raw = bytearray(source.read_bytes())
    magic,version,length,n,chunk = struct.unpack_from('<4sIII4s',raw)
    if (magic,version,length,chunk)!=(b'glTF',2,len(raw),b'JSON') or raw[24+n:28+n]!=b'BIN\0':
        raise ValueError('Expected a GLB 2.0 with a BIN chunk')
    doc = json.loads(raw[20:20+n])
    log = {'source':hashlib.sha256(raw).hexdigest(),'vertices':{},'bytes':len(raw)}
    rear_only = log['source']=='d148511018b7f02711bee66b76d6a41cc3a196c578b146f5d89d687d07c31bbc'
    if not rear_only and log['source']!='355f39cf45d09061de56fdb2c00e96309d0fb227ce641553123483b3fc0edb77':
        raise ValueError('Already processed or unsupported GLB. Use the editable source for future exports.')

    def view(id,kind):
        a = doc['accessors'][id]
        v = doc['bufferViews'][a['bufferView']]
        if a['type']!=kind or 'sparse' in a or v['buffer']!=0:
            raise ValueError('Unexpected buffer layout')
        if kind=='VEC4' and (sum(i.get('bufferView')==a['bufferView'] for i in doc['accessors'])!=1 or
                sum(id in p['attributes'].values() for m in doc['meshes'] for p in m['primitives'])!=1):
            raise ValueError('Refusing to edit a shared accessor')
        fmt = struct.Struct('<'+kind[-1]+{5126:'f',5121:'B',5123:'H'}[a['componentType']])
        offset = n+28+v.get('byteOffset',0)+a.get('byteOffset',0)
        stride = v.get('byteStride',fmt.size)
        return fmt,offset,stride,a['count']

    for part in PARTS:
        node, = [n for n in doc['nodes'] if n.get('name')==part]
        joints = [doc['nodes'][j]['name'] for j in doc['skins'][node['skin']]['joints']]
        prim, = doc['meshes'][node['mesh']]['primitives']
        p,j,w = [view(prim['attributes'][k],kind) for k,kind in [('POSITION','VEC3'),('JOINTS_0','VEC4'),('WEIGHTS_0','VEC4')]]
        if not (p[3]==j[3]==w[3] and w[0].format=='<4f'):
            raise ValueError('Expected uncompressed float weights')
        pelvis = joints.index('Pelvis')
        changed = 0
        for i in range(p[3]):
            (x,height,z),ids,weights = [list(fmt.unpack_from(raw,base+i*stride)) for fmt,base,stride,_ in (p,j,w)]
            amounts = [a*transfer(part,joints[k],height,-z,x,rear_only) for k,a in zip(ids,weights)]
            if sum(amounts)<=1e-8:
                continue
            index = ids.index(pelvis) if pelvis in ids else weights.index(0.)
            ids[index] = pelvis
            weights = [a-take for a,take in zip(weights,amounts)]
            weights[index] += sum(amounts)
            if min(weights)<0 or abs(sum(weights)-1)>.00001:
                raise ValueError('Invalid skin weights')
            for (fmt,base,stride,_),values in ((j,ids),(w,weights)):
                fmt.pack_into(raw,base+stride*i,*values)
            changed += 1
        log['vertices'][part] = changed
    log['patched'] = hashlib.sha256(raw).hexdigest()
    return raw,log


if __name__=='__main__':
    import bpy
    root = Path(__file__).resolve().parents[3]
    folder = root/'local/exports/student-actions'
    folder.mkdir(parents=True,exist_ok=True)
    raw,info = patch_glb(root/'src/actors/assets/hero-toon.glb')
    # One-time migration of the original densely packed GLB. Future exports
    # apply the same adjustment in Blender before writing the skin attributes.
    for sex in 'MF':
        src = root/f'art/characters/blender/Student{sex}.blend'
        bpy.ops.wm.open_mainfile(filepath=str(src),load_ui=False,use_scripts=False)
        counts = {part:apply_blender(bpy.data.objects[part]) for part in PARTS}
        if counts!=info['vertices']:
            raise ValueError(f'Garments disagree between Blender and GLB: {counts} vs {info["vertices"]}')
        info[sex] = counts
        bpy.ops.wm.save_as_mainfile(filepath=str(folder/src.name),compress=True,copy=True,relative_remap=False)
    (folder/'hero-toon.glb').write_bytes(raw)
    (folder/'weights.json').write_text(json.dumps(info,indent=2)+'\n',encoding='utf8')
    print(info)
