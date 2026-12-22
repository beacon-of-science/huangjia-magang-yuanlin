"""Run from the project root in Blender background mode with a factory startup."""
import base64
import json
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / '../local/renders/campus'
(ROOT/'art/campus/blender').mkdir(parents=True,exist_ok=True)
OUT.mkdir(exist_ok=True,parents=True)
(ROOT / 'local/test-output').mkdir(exist_ok=True,parents=True)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
preview = 'preview' in ARGS
reopen = 'reopen' in ARGS
blend = ROOT / 'art/campus/blender/Shunde-Campus.blend'
registration=json.loads((ROOT/'src/world/map/plan.json').read_text(encoding='utf8'))
teaching_views={
    '61':('Chunhua 4102',(-1.03,-11.05,2.47),(1.71,5.82,1.4),20),
    '62':('Computing',(7.36,-10.16,1.92),(-1.6,1.83,1.25),19),
    '63':('Teaching lab',(-1.32,-10.13,1.98),(2.75,4.15,1.48),18),
    '64':('Anatomy gallery',(-.67,.47,1.63),(.39,10.38,1.54),19),
    '65':('Dance studio',(6.97,-6.4,1.59),(-2.82,7.56,1.55),20),
}


def use_cycles(scene):
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX', 'CUDA', 'HIP'):
        try:
            prefs.compute_device_type = backend
            prefs.refresh_devices()
        except (ValueError, TypeError, RuntimeError):
            continue
        if any(device.type == backend for device in prefs.devices):
            for device in prefs.devices:
                device.use = device.type == backend
            scene.cycles.device = 'GPU'
            print('RENDER DEVICE', backend, flush=True)
            break
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 2
    scene.cycles.transparent_max_bounces = 14
    scene.cycles.sample_clamp_indirect = 4
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.resolution_percentage = 100
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.fps = 24
    scene.render.use_persistent_data = True


def collection(scene, name):
    obj = bpy.data.collections.new(name)
    scene.collection.children.link(obj)
    return obj


def move_to(obj, dest):
    for coll in list(obj.users_collection):
        coll.objects.unlink(obj)
    dest.objects.link(obj)


def camera(group, name, eye, target, lens):
    data = bpy.data.cameras.new(name)
    data.lens = lens
    data.clip_start = .06
    data.clip_end = 4500
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    obj.location = eye
    obj.rotation_euler = (Vector(target) - Vector(eye)).to_track_quat('-Z', 'Y').to_euler()
    return obj


def daylight(scene, cameras):
    world = bpy.data.worlds.new('Pearl River daylight')
    scene.world = world
    if not world.node_tree:
        world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    sky = nodes.new('ShaderNodeTexSky')
    sky.sky_type = 'MULTIPLE_SCATTERING'
    sky.sun_elevation = math.radians(38)
    sky.sun_rotation = math.radians(215)
    sky.sun_disc = False
    sky.altitude = 25
    sky.aerosol_density = 1.08
    sky.location = (-300, 0)
    bg = nodes.get('Background')
    links.new(sky.outputs[0], bg.inputs[0])
    bg.inputs['Strength'].default_value = .4
    data = bpy.data.lights.new('South China sun', 'SUN')
    data.energy = 3.4
    data.angle = math.radians(2.4)
    data.color = (1.0, .874, .706)
    light = bpy.data.objects.new('Afternoon', data)
    cameras.objects.link(light)
    light.location = (300, 485, 100)
    light.rotation_euler = Vector((-.51, .89, -.65)).to_track_quat('-Z', 'Y').to_euler()
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium Low Contrast'
    scene.view_settings.exposure = -.05
    for index, y in enumerate([546,554,559,564.5,570,574]):
        data=bpy.data.lights.new('Porch daylight' if not index else 'Passage light', 'AREA')
        data.shape='RECTANGLE'
        data.size=9 if not index else 1.24
        data.size_y=4 if not index else .18
        data.energy=480 if not index else 62
        data.color=(1,.91,.76)
        fill=bpy.data.objects.new(data.name,data)
        cameras.objects.link(fill)
        fill.location=(331.35-.01142*(y-552),y,3.4 if not index else 3.64)
        if not index:
            fill.rotation_euler=Vector((0,1,-.14)).to_track_quat('-Z','Y').to_euler()


def relief(material, scale, distance, strength):
    nodes,links=material.node_tree.nodes,material.node_tree.links
    shader=nodes.get('Principled BSDF')
    if not shader:
        return
    noise=nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=scale
    noise.inputs['Detail'].default_value=3.5
    noise.inputs['Roughness'].default_value=.61
    noise.location=(-580,-450)
    geom=nodes.new('ShaderNodeNewGeometry')
    geom.location=(-810,-450)
    links.new(geom.outputs['Position'],noise.inputs['Vector'])
    bump=nodes.new('ShaderNodeBump')
    bump.location=(-280,-435)
    bump.inputs['Strength'].default_value=strength
    bump.inputs['Distance'].default_value=distance
    links.new(noise.outputs['Fac'],bump.inputs['Height'])
    links.new(bump.outputs['Normal'],shader.inputs['Normal'])


def bake_shadows(scene):
    # Preserve glTF's 24 split vertices per box. Surface normals differ at the same position.
    objects=[o for o in scene.objects if o.get('zone','').startswith('Chunfeng_') and o.name.endswith('_BoxGeometry')]
    assert len(objects)==3
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
        for modifier in obj.modifiers:
            modifier.show_render=modifier.show_viewport=False
        attrs=obj.data.color_attributes
        attrs.new(name='CourtyardAO',type='FLOAT_COLOR',domain='POINT')
        attrs.active_color_index=attrs.find('CourtyardAO')
    bpy.context.view_layer.objects.active=objects[0]
    scene.cycles.samples=64
    old_distance=scene.world.light_settings.distance
    scene.world.light_settings.distance=1.2
    scene.render.bake.target='VERTEX_COLORS'
    bpy.ops.object.bake(type='AO',target='VERTEX_COLORS',use_selected_to_active=False)
    result={}
    for obj in objects:
        mesh=obj.data
        rgba=np.empty(len(mesh.vertices)*4,dtype=np.float32)
        mesh.color_attributes['CourtyardAO'].data.foreach_get('color',rgba)
        ao=(rgba[::4].clip(0,1)*255).round().astype(np.uint8)
        print('OCCLUSION',obj.name,len(ao),np.percentile(ao,[0,25,50,75,100]),flush=True)
        assert len(ao)%24==0 and ao.max()>180 and ao.min()<100
        result[obj['zone']]={'geometryKey':obj['geometryKey'],'occlusion':base64.b64encode(ao).decode('ascii')}
        mesh.color_attributes.remove(mesh.color_attributes['CourtyardAO'])
        for modifier in obj.modifiers:
            modifier.show_render=modifier.show_viewport=True
    (ROOT/'src/world/buildings/chunfeng-ao.json').write_text(json.dumps(result,indent=2)+'\n',encoding='ascii')
    bpy.ops.object.select_all(action='DESELECT')
    scene.render.bake.target='IMAGE_TEXTURES'
    scene.world.light_settings.distance=old_distance
    scene.cycles.samples=48


def rider(group, cameras):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / '../local/exports/campus/Rider.glb'), import_pack_images=True)
    for obj in set(bpy.data.objects) - before:
        move_to(obj, group)
    student = bpy.data.objects['Student']
    tracking = bpy.data.objects.new('Cycling path in metres', None)
    group.objects.link(tracking)
    student.parent = tracking
    shot = camera(cameras, '05 - Pedal tracking', (4.65, -.32, 1.12), (0, .02, .97), 40)
    shot.parent = tracking
    shot.data.dof.use_dof = True
    shot.data.dof.focus_distance = 4.66
    shot.data.dof.aperture_fstop = 2.8
    detail=camera(cameras,'07 - Pedal closeup',(2.48,.04,.56),(0,0,.58),44)
    detail.parent=tracking
    detail.data.dof.use_dof=True
    detail.data.dof.focus_distance=2.4
    detail.data.dof.aperture_fstop=4
    quarter=camera(cameras,'08 - Front tracking',(3.4,3.87,1.35),(0,.07,1),43)
    quarter.parent=tracking
    quarter.data.dof.use_dof=True
    quarter.data.dof.focus_distance=5.05
    quarter.data.dof.aperture_fstop=2.8
    scene = bpy.context.scene
    scene.frame_start = 1
    scene.frame_end = 48
    gap = 0
    for i in range(49):
        scene.frame_set(i)
        tracking.location = (329.5, 519 + 2*math.pi*.356*3.5*i/24, -.028)
        tracking.keyframe_insert(data_path='location', frame=i)
        bpy.context.view_layer.update()
        for side in ['Left', 'Right']:
            pedal = bpy.data.objects[side+'Pedal'].matrix_world @ Vector((0, 0, .018))
            foot = bpy.data.objects[side+'Foot'].matrix_world @ Vector((0, .055, -.108))
            gap = max(gap, (foot-pedal).length)
            if side == 'Right':
                relative = pedal - tracking.location
                assert abs(relative.y - .17*math.sin(i*math.pi/12)) < .001, (i, relative)
    print('BLENDER PEDAL CONTACT max metres', gap, flush=True)
    assert gap < .001
    scene.frame_set(1)


def interiors():
    campus=bpy.context.scene
    rooms=bpy.data.scenes.new('Campus - interior studies')
    bpy.context.window.scene=rooms
    rooms.unit_settings.system='METRIC'
    rooms['reference']='Game interiors from SMU guides. Door numbers, widths, lamps and furniture arrangements are illustrative.'
    rooms.view_settings.view_transform='AgX'
    rooms.view_settings.look='AgX - Medium High Contrast'
    use_cycles(rooms)
    rooms.cycles.max_bounces=7
    rooms.cycles.diffuse_bounces=5
    rooms.render.filepath='//../../../../local/renders/campus/Chunfeng-dorm303.png'
    bpy.ops.import_scene.gltf(filepath=str(ROOT/'../local/exports/campus/Chunfeng-Rooms.glb'),import_pack_images=True)
    cameras=collection(rooms,'13 Interior views')
    lamp_counts={}
    for group in [o for o in rooms.objects if o.parent is None and o.type=='EMPTY']:
        code=group.name[:2]
        dest=collection(rooms,group.name)
        for obj in [group,*group.children_recursive]:
            move_to(obj,dest)
            if obj.name.startswith(('Studio mirror','Studio_mirror')):
                mat=bpy.data.materials.new('Silvered practice mirror')
                if not mat.node_tree:
                    mat.use_nodes=True
                shader=mat.node_tree.nodes['Principled BSDF']
                shader.inputs['Base Color'].default_value=(.85,.91,.95,1)
                shader.inputs['Metallic'].default_value=1
                shader.inputs['Roughness'].default_value=.055
                obj.active_material=mat
            if 'BoxGeometry' in obj.name:
                # The source boxes have split face normals. Weld only coincident points before beveling.
                weld=obj.modifiers.new('Joined edges','WELD')
                weld.merge_threshold=.00001
                bevel=obj.modifiers.new('Soft arrises','BEVEL')
                bevel.width=.005
                bevel.segments=2
                bevel.use_clamp_overlap=False
                bevel.harden_normals=True
        x=group.location.x
        def light(name,loc,energy,w,h,colour,rotation=(0,0,0)):
            data=bpy.data.lights.new(name,'AREA')
            data.shape='RECTANGLE';data.size=w;data.size_y=h
            data.energy=energy*{'09':1,'41':1,'10':.53,'11':.21,'12':.22,'40':.42,'42':1}.get(group.name[:2],.32)
            data.color=colour
            lamp=bpy.data.objects.new(name,data)
            lamp.location=(x+loc[0],loc[1],loc[2]);lamp.rotation_euler=rotation
            dest.objects.link(lamp)
        warm=(1,.91,.79)
        if group.name.startswith(('09','41')):
            for s in (-1,1):
                for y in (-4,0,4):
                    light('Dorm light',(s*1.395,y,2.73),44,2.02,.66,warm)
            light('Balcony daylight',(.88,4.61,1.74),245,3.32,1.78,(.73,.85,1),(-math.pi/2,0,0))
        elif group.name.startswith('10'):
            for s in (-1,1):
                light('Hall daylight',(s*10.61,0,1.69),240,1.72,3.7,(.74,.88,1),(0,s*math.pi/2,0))
                light('Hall light',(s*5.48,0,2.72),172,2,.66,warm)
            light('Central downlight',(0,0,2.91),89,2,.66,warm)
        elif group.name.startswith('42'):
            for dx in (-11,-4,4,11):
                for y in (-16,-8,0,8,16):
                    light('Arena lighting',(dx,y,8.24),810,4,3,(1,.95,.84))
        elif group.name.startswith('40'):
            for dx in (-5,0,5):
                for y in (-5,0,5):
                    light('Store lighting',(dx,y,4.05),427,3,3,(1,.96,.91))
        elif code in teaching_views:
            title,eye,target,lens=teaching_views[code]
            camera(cameras,code+' - '+title,(x+eye[0],*eye[1:]),(x+target[0],*target[1:]),lens)
            for s in (-1,1):
                high=code=='61' and s>0
                light('Teaching windows',(s*9.26,0,3.61 if high else 2.45),850 if high else 1910,
                      .9 if high else 2.51,18,(.75,.86,1),(0,s*math.pi/2,0))
                for dx in (1.77,4.87,8.0):
                    for y in (-7.55,0,7.55):
                        light('Classroom lighting',(s*dx,y,4.45 if code=='61' else 4.3),185,1.2,4.53,(1,.948,.87))
        elif group.name.startswith(('32','33','36','37','38','39','43','44')):
            if group.name.startswith('37'):
                for row in range(3):
                    for col in range(6):
                        light('Pod light',((col-2.5)*3.22,-4.25+row*5.76,2.24),71,1.53,.27,(1,.92,.8))
            for s in (-1,1):
                light('Library tall windows',(s*10.77,0,2.41),1750,2.5,15.9,(.71,.87,1),(0,s*math.pi/2,0))
                for dx in (2.7,6.65,9.8):
                    for y in (-6,0,6):
                        light('Reading table pendant',(s*dx,y,4.02),144,.27,5.3,(1,.934,.84))
        else:
            for s in (-1,1):
                for y in (-4,0,4):
                    light('Common room',(s*3.95,y,4.25),256,2.02,.66,warm)
            if group.name.startswith('11'):
                light('Kitchen daylight',(0,7.57,2.2),850,12,2.2,(.76,.88,1),(-math.pi/2,0,0))
            else:
                for s in (-1,1):
                    light('Library daylight',(s*7.57,0,2.04),590,2,11.9,(.76,.88,1),(0,s*math.pi/2,0))
        lamp_counts[code]=sum(o.type=='LIGHT' for o in dest.objects)
    rooms.camera=camera(cameras,'09 - Dorm 303',(0,-4.52,1.56),(0,2.15,1.45),15.5)
    camera(cameras,'10 - Third floor',(23.48,-.71,1.55),(34,1.35,1.62),21)
    camera(cameras,'11 - Student kitchen',(59.3,-3.95,1.72),(64.05,5.24,.98),26)
    camera(cameras,'12 - Reading room',(101.55,-5.31,1.92),(95.6,3.51,1.14),26)
    print('ROOMS',len(rooms.objects),'objects',len([o for o in rooms.objects if o.type=='LIGHT']),'lights',flush=True)
    camera(cameras,'32 - Library lobby',(128,-8.29,1.69),(127.1,4.65,1.83),19.5)
    camera(cameras,'33 - Study hall',(160.74,-8.1,1.59),(158.66,3.7,1.41),21)
    camera(cameras,'36 - Library electronics',(192.6,-1.63,1.69),(192,7.6,1.5),23)
    camera(cameras,'37 - Study pods',(224.6,-9.31,1.58),(223.4,.13,1.4),17.5)
    camera(cameras,'38 - Discussion room',(260.43,-4.94,1.66),(255.87,1,1.38),25)
    camera(cameras,'39 - Donations',(282.06,-8.51,1.61),(280.26,1.05,1.41),24)
    camera(cameras,'40 - Ruyi counter',(320.13,-3.2,1.57),(320,1.95,1.34),26)
    camera(cameras,'41 - Chunlin balcony',(352,1.17,1.61),(352,4.45,1.29),16)
    camera(cameras,'42 - Arena court',(384,-15.02,4.41),(384,4.5,2.07),18)
    camera(cameras,'43 - Social sciences',(420.44,-7.69,1.68),(422.94,5.7,1.48),24)
    camera(cameras,'44 - Discussion lobby',(448,-8.3,1.69),(448,7.2,1.73),22)
    assert sum(n for code,n in lamp_counts.items() if code not in teaching_views)==241, lamp_counts
    assert all(lamp_counts.get(code)==20 for code in teaching_views), lamp_counts
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.window.scene=campus
    return rooms


def register_drawing(scene):
    group=collection(scene,'22 SMU master plan - toggle to compare')
    mat=np.array(registration['transform'])
    x,y,u,v=registration['crop']
    corners=(np.array([[x,y],[u,y],[u,v],[x,v]])-mat[2])@np.linalg.inv(mat[:2])
    grid=bpy.data.meshes.new('Registered SMU 2019 drawing')
    grid.from_pydata([(a,-b,49) for a,b in corners],[],[(0,3,2,1)])
    uv=grid.uv_layers.new(name='Plan UV')
    for i,xy in enumerate([(0,1),(0,0),(1,0),(1,1)]):
        uv.data[i].uv=xy
    plane=bpy.data.objects.new('2019 official plan',grid)
    group.objects.link(plane)
    plane['source']=registration['page']
    plane['check_rms_m']=registration['stats']['rms']
    image=bpy.data.images.load(str(ROOT/'src/world/map/official-plan.webp'))
    material=bpy.data.materials.new('Plan comparison')
    if not material.node_tree:
        material.use_nodes=True
    nodes=material.node_tree.nodes
    tex=nodes.new('ShaderNodeTexImage');tex.image=image;tex.location=(-560,40)
    shader=nodes['Principled BSDF']
    material.node_tree.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Alpha'].default_value=.58
    grid.materials.append(material)
    group.hide_render=True
    group.hide_viewport=True


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = 'Shunde campus - North Gate to Lingyun'
    scene.unit_settings.system = 'METRIC'
    scene['reference'] = 'SMU master plan registered to local OSM coordinates. Heights, exact entrances and details are estimates.'
    scene['official_plan'] = registration['page']
    scene['mapping'] = 'OpenStreetMap contributors, ODbL. 1 unit = 1 metre. +X west / +Y south / +Z up.'
    use_cycles(scene)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / '../local/exports/campus/Shunde-Campus.glb'), import_pack_images=True)
    groups = {str(id):collection(scene, name) for id,name in [(1347352441,'01 Chunfeng - North'),(1347352442,'02 Chunfeng - Middle'),(1347352444,'03 Chunfeng - South')]}
    campus=collection(scene,'04 Campus context')
    vegetation=collection(scene,'05 Garden canopy')
    cameras=collection(scene,'06 Views and daylight')
    cycling=collection(scene,'07 Student and bicycle')
    stands=collection(scene,'21 Athletics stands')
    teaching={key:collection(scene,title) for key,title in [('Chunhua','31 Chunhua classrooms'),('Qiushi','32 Qiushi laboratories')]}
    sectors={key:collection(scene,title) for key,title in [('Chunlin','33 Chunlin east gate and residences'),
        ('Taoran','34 Taoran restaurant'),('GuideGarden','35 Guide gardens and squares'),
        ('Wetland','36 Wetland park'),('Guide','37 Visitor-map buildings - estimated'),
        ('Residence','38 Student residence courtyards'),('Zijing','39 Zijing hall and three stairways'),
        ('CollegeGate','40 Residence gates'),('CollegeGarden','41 Residence gardens'),('Zhujiang','42 Clinic crossing')]}
    zones={key:collection(scene,name) for key,name in [
        ('NorthGate_1580039819','14 North gate'),('Zhaobi','15 Inscription screen'),
        ('Administration_Flag','16 Flag court'),('Athletics_Fence','17 Athletics'),
        ('Lingyun_Platform','18 Tower terrace and square'),('Lingyun_Tower','19 Lingyun tower'),('Lingyun_Upper','19A Tower upper terrace'),
        ('Yishui_Clinic','20 Yishui clinic'),('Library_Center','23 Library central hall'),
        ('Library_Wings','24 Library wings and canopy'),('Administration_Hall','25 Administration hall'),
        ('Rehab_Hall','26 Rehabilitation'),('BME_Hall','27 Biomedical engineering - estimated position'),
        ('WishTree','28 Wishing hill'),('Ruyi_Store','29 Ruyi convenience shop'),('Arena_1234356429','30 Arena'),
        ('Ruyi_SouthGate','43 Ruyi arcade'),('Mudan_Pavilion','44 Mudan pavilion'),('DragonBoat','45 Dragon boat'),
        ('West_LakeSteps','46 Jinghu west steps'),('East_LakeSteps','47 Jinghu east steps'),('Nanfang_Avenue_Parterre','48 Avenue planting')]}
    for obj in list(bpy.data.objects):
        tag = obj.get('zone','').split('_')[-1]
        dest = groups.get(tag,vegetation if obj.name.startswith('Canopy_') else campus)
        dest=zones.get(obj.get('zone'),dest)
        dest=teaching.get(obj.get('zone','').split('_')[0],dest)
        dest=sectors.get(obj.get('zone','').split('_')[0],dest)
        if obj.get('zone')=='Library_Auditorium':
            dest=zones['Library_Wings']
        for key,ids in [('Chunlin',[1347352438,1347352443]),('Taoran',[1234356435]),
                        ('Residence',[1347205831,1347352436,1347352437,1347352439,1347352440]),
                        ('Guide',['canteen-estimate','housing-estimate','students-estimate'])]:
            if obj.get('osmId',obj.get('modelId')) in ids or any(obj.name=='Roof_'+str(i) for i in ids):
                dest=sectors[key]
        for number,zone in [(22070478,'Library_Wings'),(1580069533,'Library_Center'),(1234356433,'Administration_Hall'),(22070477,'Rehab_Hall'),('bme-estimate','BME_Hall'),(1234356429,'Arena_1234356429')]:
            if obj.get('osmId',obj.get('modelId'))==number or obj.name=='Roof_'+str(number):
                dest=zones[zone]
        if obj.name.startswith(('CultureSquare','Culture paving','Lingyun terrace')):
            dest=zones['Lingyun_Platform']
        if obj.name.startswith('Athletics_'):
            dest=zones['Athletics_Fence']
        if obj.name.startswith('Stand_'):
            dest=stands
        record=next((r for r in registration['samples'] if r['id']==obj.get('osmId')),None)
        if record:
            obj['SMU pixel bounds']=record['sourceBox']
            obj['SMU geometry adjusted']=record['adjusted']
        move_to(obj,dest)
        if dest in zones.values() and obj.name.endswith('_BoxGeometry'):
            weld=obj.modifiers.new('Stone edges','WELD')
            weld.merge_threshold=.00001
            bevel=obj.modifiers.new('Fine profile','BEVEL')
            bevel.segments=2
            bevel.width=.008
            bevel.harden_normals=True
            bevel.use_clamp_overlap=True
        if tag in groups and obj.name.endswith('_BoxGeometry'):
            bevel=obj.modifiers.new('Stone and timber arrises','BEVEL')
            bevel.width=.009
            bevel.segments=2
            bevel.limit_method='ANGLE'
            bevel.harden_normals=True
            bevel.use_clamp_overlap=False
    for tag,group in groups.items():
        assert len(group.objects)>8, (tag,len(group.objects))
    for group in teaching.values():
        assert sum('osmId' in obj for obj in group.objects)>=9, group.name
    for mat in bpy.data.materials:
        if not mat.node_tree:
            continue
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        if not bsdf:
            continue
        if mat.get('surface')=='masonry and glazing':
            if not bsdf.inputs['Roughness'].is_linked:
                bsdf.inputs['Roughness'].default_value=.71
            bsdf.inputs['Metallic'].default_value=0
        elif mat.name.startswith('CampusWindows'):
            bsdf.inputs['Metallic'].default_value=.3
            bsdf.inputs['Roughness'].default_value=.24
            bsdf.inputs['Coat Weight'].default_value=.36
        elif mat.name.startswith(('AmberTile','SlateTile','TeachingSlate')):
            bsdf.inputs['Roughness'].default_value=.52
            bsdf.inputs['Coat Weight'].default_value=.21
        elif mat.name.startswith(('CampusBrick','Library brick')):
            bsdf.inputs['Roughness'].default_value=.89
        else:
            bsdf.inputs['Roughness'].default_value=.72
    plaster=bpy.data.objects['Chunfeng_1347352441_BoxGeometry'].active_material.copy()
    plaster.name='Chunfeng - fine pigmented render'
    relief(plaster,57,.003,.29)
    for group in groups.values():
        for obj in group.objects:
            if obj.name.endswith('_BoxGeometry'):
                obj.active_material=plaster
    relief(bpy.data.objects['Footways'].active_material,36,.006,.35)
    water=bpy.data.objects['Water_22069852_1580069573'].active_material
    water.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.19
    relief(water,1.6,.14,.4)
    daylight(scene,cameras)
    camera(cameras,'01 - Entrance',(368.3,590.40,2.04),(355.35,590.323,2.61),33)
    camera(cameras,'02 - Front elevation',(331.2,503,6.15),(331.35,553.7,10.72),23)
    camera(cameras,'03 - Campus aerial',(270,450,120),(355,606,4),32)
    camera(cameras,'04 - North east corner',(283,514,8.8),(321,555,10.5),24)
    campus_view=camera(cameras,'06 - University',(155,-1010,1510),(155,374,0),43)
    campus_view.data.type='ORTHO'
    campus_view.data.ortho_scale=1550
    main=camera(cameras,'13 - North Gate',(1.88,-46.8,1.62),(1.88,-3.75,10.82),24.5)
    camera(cameras,'14 - Screen across Zhujiang Avenue',(1.885,30.1,1.59),(1.885,54.67,2.78),36)
    camera(cameras,'15 - Shunde Xinyuan Ji',(1.885,69.5,1.59),(1.885,54.67,2.86),25)
    camera(cameras,'16 - Flag court',(-16.4,312.7,2.15),(3.43,372,10.57),23)
    camera(cameras,'17 - Running track',(506.25,227,1.83),(549,182.5,3.24),27)
    camera(cameras,'18 - Tower from culture square',(199.6,548.3,1.7),(168.28,493.98,17.9),24)
    camera(cameras,'19 - Tower facing clinic',(176.45,507.55,2.97),(212.22,608,5.88),32)
    camera(cameras,'20 - Clinic facing square',(212.22,599,2.01),(168.28,493.98,16.9),39)
    camera(cameras,'21 - Lake plaza and clinic',(297,507,107),(193,552,4),29)
    camera(cameras,'22 - Yishui clinic',(208,579,1.72),(212.22,608,7.62),24)
    camera(cameras,'23 - Gate passage',(1.88,-26.1,1.59),(1.88,-3.75,9.25),19)
    camera(cameras,'24 - Athletics aerial',(475,112,90),(562,214,1),24)
    survey=camera(cameras,'25 - Registered orthographic',(171.7,438.84,1570),(171.7,438.84,0),44)
    survey.rotation_euler=(0,0,math.pi);survey.data.type='ORTHO';survey.data.ortho_scale=1440
    camera(cameras,'26 - Seventeen arches',(80,468,6.5),(162,429,4.8),34)
    camera(cameras,'27 - Avenue and lecture wings',(6,38,98),(3,282,4),29)
    camera(cameras,'28 - Grandstand',(550,170,5.2),(627,202,4),28)
    camera(cameras,'29 - Library north entrance',(2.34,469.6,2.62),(2.34,521,12.9),19)
    camera(cameras,'30 - Library courtyard',(77.9,461,95),(2.3,550,8),29)
    camera(cameras,'31 - Administration and flag plaza',(67,294,51),(2.87,373.6,5.5),27)
    camera(cameras,'34 - Chunfeng open court',(331.34,563.39,1.68),(350.64,563.39,8.45),17)
    camera(cameras,'35 - Chunfeng dormitory courts',(456,509,123),(363,617,6),32)
    camera(cameras,'45 - Wishing hill',(112,650,2.13),(112,670,7.82),20)
    camera(cameras,'46 - Ruyi shop',(473.92,432.65,1.64),(471.1,415.23,2.58),25)
    camera(cameras,'47 - Rehabilitation',(-251.05,372.75,2.1),(-275.84,380.49,9.2),18)
    camera(cameras,'48 - Engineering',(-309.76,235.51,2.42),(-333.57,243.14,9.65),18)
    camera(cameras,'56 - Engineering and rehabilitation',(-232,170,141),(-338,310,7.25),28)
    camera(cameras,'49 - Basketball',(450.6,251.9,3.71),(444.7,234,2.21),25)
    camera(cameras,'50 - Tennis',(456.65,195.54,2.17),(462.67,178.65,.95),25)
    camera(cameras,'51 - Badminton',(457.55,123.32,2.44),(453.9,115.4,1.21),21)
    camera(cameras,'52 - Arena east entrance',(395.6,36.54,2.12),(436.03,36.85,10.29),19)
    camera(cameras,'53 - Library arch detail',(-5.64,487.62,2.03),(2.35,510,10.13),19)
    camera(cameras,'54 - Lingyun stone base',(184.62,521.11,1.76),(174.98,505.12,3.65),21)
    camera(cameras,'55 - Administration north',(3.42,350.6,2.1),(3.4,381.8,10.8),19)
    camera(cameras,'57 - Chunhua north',(52.5,235.5,3.12),(61.3,281.1,12.4),25)
    camera(cameras,'58 - Qiushi north',(-53.8,222.5,3.51),(-61.5,275.3,13.7),23)
    camera(cameras,'59 - Chunhua gallery',(146.4,303.5,2.21),(146.9,328,5.01),21)
    camera(cameras,'60 - Qiushi gallery',(-163.6,291.1,2.04),(-185.6,292.43,4.28),20)
    camera(cameras,'66 - Teaching district',(12,31,210),(0,291,5),22)
    camera(cameras,'67 - Top of the west stand',(631.36,260.30,6.36),(553.36,208.95,1.92),19)
    camera(cameras,'68 - Chunlin east gate',(508.56,430.4,1.74),(527.66,430.51,3.28),22)
    camera(cameras,'69 - Taoran south gate',(354.7,431.4,2.16),(354.64,404.79,7.46),19)
    camera(cameras,'70 - Wetland shore',(113,690,6.83),(137,712,1.34),21)
    camera(cameras,'71 - Apricot garden',(526,767.4,9.73),(525,790,1.5),22)
    camera(cameras,'72 - East courts',(-288,513,27),(-290,553,1.6),21)
    camera(cameras,'73 - Second dining hall',(266,638.4,2.44),(266,673,5.64),22)
    camera(cameras,'74 - Library east wing',(-35,475,11.4),(1,530,13.29),22)
    camera(cameras,'75 - Auditorium',(-40.98,506.2,1.84),(-40.98,522.23,4.44),22)
    camera(cameras,'76 - Zijing south steps',(3.05,486,3.26),(3.06,435,12.6),26)
    register_drawing(scene)
    # A studio base under the site keeps the surveyed boundary legible from orbit.
    bpy.ops.mesh.primitive_plane_add(size=7000,location=(155,424,-4.26))
    base=bpy.context.object
    base.name='Survey backdrop'
    move_to(base,campus)
    ground=bpy.data.materials.new('Model base - muted jade')
    if not ground.node_tree:
        ground.use_nodes=True
    ground.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.078,.145,.14,1)
    ground.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.94
    base.data.materials.append(ground)
    rider(cycling,cameras)
    scene.camera=main
    interiors()
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.region_3d.view_perspective='CAMERA'
                space.overlay.show_overlays=False
                space.clip_end=5000
                space.shading.type='SOLID'
                space.shading.color_type='VERTEX'
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.preferences.filepaths.save_version=0
    bpy.context.preferences.filepaths.file_preview_type='NONE'
    bpy.ops.file.pack_all()
    scene.render.filepath='//../../../../local/renders/campus/Shunde-gate.png'
    scene.render.image_settings.color_mode='RGB'
    scene.render.use_file_extension=True
    scene.render.use_overwrite=True
    bpy.ops.wm.save_as_mainfile(filepath=str(blend),compress=True)
    return scene


if reopen:
    bpy.ops.wm.open_mainfile(filepath=str(blend))
    scene=bpy.context.scene
    use_cycles(scene)
    use_cycles(bpy.data.scenes['Campus - interior studies'])
else:
    scene=build()
if 'bake' in ARGS:
    bake_shadows(scene)
if 'match' in ARGS:
    scene.camera=bpy.data.objects['01 - Entrance']
    scene.render.resolution_x=1600
    scene.render.resolution_y=1066
    scene.render.filepath=str(OUT/'Chunfeng-match.png')
    bpy.ops.render.render(write_still=True,scene=scene.name)
    scene.render.resolution_x=1920
    scene.render.resolution_y=1080
views={'01':'entrance','02':'front','03':'aerial','04':'corner','05':'bicycle','06':'campus','07':'pedals','08':'tracking'}
views.update({'09':'dorm303','10':'corridor','11':'kitchen','12':'reading'})
views.update({'25':'plan','26':'bridge','27':'avenue','28':'stands'})
views.update({'29':'library','30':'library-aerial','31':'admin','32':'library-lobby','33':'library-study','34':'chunfeng-court','35':'chunfeng-aerial'})
views.update({'36':'library-digital','37':'library-pods','38':'library-seminar','39':'library-donations',
              '40':'cashier','41':'balcony','42':'arena-inside','43':'library-social','44':'library-meeting',
              '45':'wishes','46':'store','47':'rehab','48':'bme','49':'basketball','50':'tennis',
              '51':'badminton','52':'arena','53':'library-arch','54':'tower-base','55':'admin-front','56':'faculty-aerial'})
views.update({'13':'gate','14':'screen','15':'inscription','16':'flag','17':'track','18':'lingyun',
              '19':'from-tower','20':'from-clinic','21':'square','22':'clinic','23':'passage','24':'stadium'})
views.update({'57':'chunhua','58':'qiushi','59':'chunhua-gallery','60':'qiushi-gallery','61':'lecture',
              '62':'computer','63':'lab','64':'anatomy','65':'dance','66':'teaching-aerial','67':'stands-top'})
views.update({'68':'chunlin-east','69':'taoran-south','70':'wetland','71':'xingyuan',
              '72':'east-courts','73':'canteen','74':'library-east','75':'auditorium','76':'zijing'})
for code in (s for s in ARGS if s in views):
    target=bpy.data.scenes['Campus - interior studies'] if 9<=int(code)<=12 or code in ('32','33') or 36<=int(code)<=44 or code in teaching_views else scene
    target.view_settings.exposure=1.55 if code=='34' else 0 if target!=scene else -.05
    target.camera=next(o for o in target.objects if o.type=='CAMERA' and o.name.startswith(code+' -'))
    target.render.resolution_percentage=40 if preview else 100
    target.render.resolution_y=1480 if code=='25' else 1080
    target.cycles.samples=5 if preview else 48
    prefix='Shunde-' if int(code)>12 else 'Chunfeng-'
    target.render.filepath=str((ROOT / 'local/test-output' if preview else OUT)/(prefix+views[code]+'.png'))
    print('RENDERING',target.render.filepath,flush=True)
    bpy.ops.render.render(write_still=True,scene=target.name)
if 'motion' in ARGS:
    scene.render.resolution_x=1280
    scene.render.resolution_y=720
    scene.render.resolution_percentage=100
    scene.cycles.samples=12
    for code in ['05','07','08']:
        scene.camera=next(o for o in scene.objects if o.type=='CAMERA' and o.name.startswith(code+' -'))
        scene.render.filepath=str(ROOT/'local/test-output'/('ride-'+code+'-'))
        print('RENDERING',scene.camera.name,flush=True)
        bpy.ops.render.render(animation=True)
