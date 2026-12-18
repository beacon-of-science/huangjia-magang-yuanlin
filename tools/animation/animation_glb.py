'''One clip per binary glTF, using the game's joint names and local bind transforms.'''
import json
import struct
from itertools import chain


def encode(base, joints, name, samples, seconds, provenance):
    index = {old:new for new,old in enumerate(joints)}
    nodes = []
    for old in joints:
        original = base['nodes'][old]
        node = {k:original[k] for k in ('name','rotation','translation','scale') if k in original}
        if 'children' in original:
            node['children'] = [index[i] for i in original['children']]
        nodes.append(node)
    clip = dict(name=name, channels=[], samplers=[], extras=provenance)
    doc = dict(asset=dict(version='2.0', generator='ShundeStudent retarget'), scene=0,
               scenes=[dict(nodes=[index[joints[0]]])], nodes=nodes, animations=[clip],
               accessors=[], bufferViews=[], buffers=[])
    binary = bytearray()

    def accessor(values, kind, **bounds):
        offset = len(binary)
        binary.extend(struct.pack(f'<{len(values)}f', *values))
        view = len(doc['bufferViews'])
        doc['bufferViews'].append(dict(buffer=0,byteOffset=offset,byteLength=len(binary)-offset))
        doc['accessors'].append(dict(bufferView=view,componentType=5126,count=len(samples),type=kind,**bounds))
        return view

    times = accessor([seconds*i/(len(samples)-1) for i in range(len(samples))], 'SCALAR',
                     min=[0], max=[seconds])
    reference, = [a for a in base['animations'] if a['name']==name]
    for channel in reference['channels']:
        old, path = channel['target']['node'], channel['target']['path']
        bone = base['nodes'][old]['name']
        if (path, bone) == ('translation','Pelvis'):
            out = accessor(list(chain.from_iterable(p for p,_ in samples)), 'VEC3')
        elif path == 'rotation':
            out = accessor([v for _,q in samples for v in (q[bone].x,q[bone].y,q[bone].z,q[bone].w)], 'VEC4')
        else:
            raise ValueError(f'Unexpected channel: {bone}.{path}')
        clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=index[old],path=path)))
        clip['samplers'].append(dict(input=times,output=out,interpolation='LINEAR'))
    doc['buffers'] = [dict(byteLength=len(binary))]
    text = json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
    text += b' ' * (-len(text)%4)
    return (struct.pack('<4sIII4s', b'glTF',2,28+len(text)+len(binary),len(text),b'JSON')
            + text + struct.pack('<I4s',len(binary),b'BIN\0') + binary)
