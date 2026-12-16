"""Run with Blender in background mode after opening Shunde-Campus.blend."""
from collections import Counter
import bpy

scene = bpy.context.scene
graph = bpy.context.evaluated_depsgraph_get()
targets = {
    '13': ('NorthGate_',), '29': ('Library_',), '31': ('Administration_',),
    '52': ('Arena_', 'Building_1234356429'), '57': ('Chunhua_2',), '58': ('Qiushi_3',),
    '59': ('Chunhua_Galleries',), '60': ('Qiushi_Galleries',), '67': ('Athletics_',),
}
assert len([o for o in bpy.data.objects if o.type == 'CAMERA']) == 67
assert not [i.name for i in bpy.data.images if i.source == 'FILE' and not i.packed_file]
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
