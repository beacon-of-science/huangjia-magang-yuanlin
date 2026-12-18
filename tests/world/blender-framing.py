"""Run with Blender in background mode after opening Shunde-Campus.blend."""
from collections import Counter
import bpy
from mathutils import Vector

scene = bpy.context.scene
graph = bpy.context.evaluated_depsgraph_get()
targets = {
    '13': ('NorthGate_',), '29': ('Library_',), '31': ('Administration_',),
    '52': ('Arena_', 'Building_1234356429'), '57': ('Chunhua_2',), '58': ('Qiushi_3',),
    '59': ('Chunhua_Galleries',), '60': ('Qiushi_Galleries',), '67': ('Athletics_',),
    '68': ('Chunlin_',), '69': ('Taoran_',), '74': ('Library_',), '75': ('Library_',),
    '76': ('Zijing_',),
}
assert len([o for o in bpy.data.objects if o.type == 'CAMERA']) == 76
assert not [i.name for i in bpy.data.images if i.source == 'FILE' and not i.packed_file]
residences={1347205831, *range(1347352436,1347352445)}
verified=set()
for obj in scene.objects:
    identity=obj.get('osmId')
    if identity not in residences:
        continue
    centre=obj.matrix_world @ (sum((Vector(p) for p in obj.bound_box),Vector())/8)
    centre.z=1.65
    for delta in (-4,0,4):
        hit, _, _, _, obstruction, _=scene.ray_cast(graph,centre+Vector((delta,0,0)),(0,0,1),distance=35)
        assert not hit, (identity,delta,obstruction.name)
    for side in (-1,1):
        start=Vector((centre.x,centre.y+side*8,40))
        hit, point, _, _, _, _=scene.ray_cast(graph,start,(0,0,-1),distance=40)
        assert hit and point.z>19, (identity,side,point)
    verified.add(identity)
assert verified==residences, residences-verified
print('Ten open residence courtyards and twenty flanking roofs verified')
plaque=next(o for o in scene.objects if o.name.startswith('NorthGate_Calligraphy'))
for distance in (26.1, 36, 46.8):
    eye=Vector((1.885,-distance,1.59))
    for u in (-.43,-.26,-.09,.09,.26,.43):
        for v in (-.42,0,.42):
            point=plaque.matrix_world @ Vector((u*17.82,v*2.32,0))
            hit, _, _, _, front, _=scene.ray_cast(graph,eye,(point-eye).normalized(),distance=75)
            assert hit and front==plaque, (distance,u,v,front)
print('All six characters clear of the gate beams at three approach distances')
failed = []
for code, prefixes in targets.items():
    camera = next(o for o in scene.objects if o.type == 'CAMERA' and o.name.startswith(code+' -'))
    frame = camera.data.view_frame(scene=scene)
    hits = Counter()
    # Inspect a 44% by 47% central crop. Even transparent leaf cards count as blockers.
    for i in range(7,18):
        for j in range(4,11):
            u, v = (i+.5)/25, (j+.5)/15
            point = frame[2].lerp(frame[1], u).lerp(frame[3].lerp(frame[0], u), v)
            ray = camera.matrix_world.to_quaternion() @ point.normalized()
            hit, _, _, _, obj, _ = scene.ray_cast(graph, camera.location, ray, distance=900)
            hits[(obj.get('zone') or obj.name) if hit else 'Sky'] += 1
    subject = sum(n for key, n in hits.items() if key.startswith(prefixes))
    leaves = sum(n for key, n in hits.items() if key.startswith(('Canopy_', 'Details_Icosahedron')))
    print(camera.name, 'subject', subject, 'foliage', leaves, 'of 77')
    if subject < 26 or leaves > 24:
        failed.append((camera.name, hits.most_common(5)))
assert not failed, failed
