from pathlib import Path
import bpy

root = Path(__file__).resolve().parents[3]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = 'Residence | Midnight'
scene.unit_settings.system = 'METRIC'

def finish(name, color, glow=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    if not mat.node_tree:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = .54
    if glow:
        bsdf.inputs['Emission Color'].default_value = (*color, 1)
        bsdf.inputs['Emission Strength'].default_value = glow
    return mat

def box(name, location, dims, mat, parent=None, bevel=.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    ob = bpy.context.object
    ob.name = name
    ob.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.parent = parent
    ob.data.materials.append(mat)
    mod = ob.modifiers.new('Soft edge', 'BEVEL')
    mod.width, mod.segments = bevel, 2
    return ob

metal = finish('Jade aluminium', (.046,.154,.147))
stone = finish('Speckled granite', (.48,.54,.53))
plaster = finish('Limewash', (.72,.68,.55))
brick = finish('Fired brick', (.47,.139,.068))
light = finish('Warm dorm light', (1,.62,.24), .93)
oak = finish('Beech', (.5,.235,.094))
glass = finish('Reflected amber', (.68,.43,.23), .32)
floor = finish('Blue slate', (.077,.117,.156))
for s in (-1,1):
    box('Pier',(s*2.59,0,2),(2.82,.26,4),plaster)
    box('Jamb',(s*1.15,-.14,1.68),(.085,.14,1.86),metal)
    for i in range(9):
        box('Brick course',(s*1.63,-.156,.16+.32*i),(.49,.093,.307),brick)
box('Spandrel',(0,0,.38),(2.36,.26,.76),plaster)
box('Header',(0,0,3.3),(2.36,.26,1.4),plaster)
box('Sill',(0,-.08,.77),(2.66,.55,.13),stone,bevel=.025)
box('Canopy',(0,-.24,2.74),(2.77,.84,.13),stone)
box('Light strip',(0,-.49,2.662),(1.54,.07,.028),light)
for h in (.87,2.56):
    box('Track',(0,-.151,h),(2.36,.135,.081),metal)
for i in range(2):
    bpy.ops.object.empty_add(type='PLAIN_AXES', location=(i*1.12-.56,-.22+i*.084,1.71))
    frame = bpy.context.object
    frame.name = 'SlidingPanel' if not i else 'FixedPanel'
    box('Tint',(0,0,0),(1.065,.022,1.57),glass,frame)
    for s in (-1,1):
        box('Stile',(.535*s,0,0),(.06,.072,1.66),metal,frame)
        box('Rail',(0,0,.798*s),(1.12,.072,.062),metal,frame)
    box('Transom',(0,0,.46),(1.08,.06,.04),metal,frame)
    box('Pull',(-.46,-.055,-.21),(.037,.054,.21),stone,frame)
box('Back wall',(0,2.42,1.84),(8,.12,3.68),plaster)
box('Inner light',(0,1.9,2.66),(2,.26,.08),light)
box('Desk',(0,1.88,.8),(2.58,.82,.08),oak)
for i in range(8):
    h = .27+.04*(i%3)
    box('Textbook',(.025+i*.077,1.72,.84+h/2),(.074,.22,h),[brick,metal,stone][i%3])
for i in range(10):
    box('Paving',(0,2.1-i*.61,-.052),(8,.605,.1),floor)
bpy.context.preferences.filepaths.save_version=0
(root/'art/campus/blender').mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/campus/blender/Residence-Night.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'src/world/interiors/residence-night.glb'), export_format='GLB',export_apply=True)
