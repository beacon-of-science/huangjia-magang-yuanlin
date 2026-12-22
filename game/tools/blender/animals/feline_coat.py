"""Coat pigmentation and shared detail texture setup."""
from math import sin,cos
import bpy

def ease(v,a,b):
    f=min(1,max(0,(v-a)/(b-a)))
    return f*f*(3-2*f)

def pigment(p):
    x,y,z=p
    u=abs(x)
    face=ease(y,266,310)*ease(z,147,200)
    tail=ease(-z,225,252)
    var=sin(x*.49+cos(z*.32))+sin(y*.64+z*.37)
    bib=max(ease(y,190-abs(z)*.32,118-abs(z)*.32),ease(62-u+.28*(z-200),12,37)*ease(z,176,211)*ease(y,295,230))
    muzzle=ease(z,281,303)*ease(y,329,316)*ease(u,48,26)
    toe=ease(y+var*2,48+9*sin(z),29)
    brow=min(abs(u-9-.21*(y-353)),abs(u-24-.35*(y-353)))
    cheek=min(abs(y-323-.29*(u-44)),abs(y-336-.24*(u-44)))
    mask=max(ease(brow,6,2)*ease(y,354,370),ease(cheek,5,1)*ease(u,38,57))
    stripe=ease(sin(z*.142+.027*y+1.4*sin(y*.042+z*.023)+.18*var),.3,.92)*ease(y,148,252)
    stripe=max(stripe,ease(sin(y*.19+.015*z),.38,.84)*ease(y,138,90))
    stripe=stripe*(1-face)+mask*face
    stripe=stripe*(1-tail)+tail*ease(cos(z*.124),-.18,.36)
    blaze=ease(abs(x+7*sin(y*.06))+.55*(y-329)+.9*var,30,17)*ease(z,259,300)
    patches=sin(.036*z+.017*x)+.7*cos(.049*x+.025*y)+.64*sin(.075*y-.018*z)+.032*var
    black=max(tail,face,ease(patches+.012*(y-217),-.32,.04))*(1-max(blaze,toe,bib))
    orange=ease(sin(z*.039)+cos(y*.051)+.05*var+x*.016,-.16,.14)
    tort=ease(patches+sin(y*.16+x*.13)+.6*cos(.18*z+x*.08)+.32*var,.43,1.09)
    ear=ease(y,375,391)*ease(z,206,219)*ease(abs(u-55-(y-380)*.31),21-(y-380)*.23,10-(y-380)*.16)
    ao=(.91+.039*var+.09*ease(y,176,303))*(1-.24*ease(y,56,2))
    def mix(a,b,k): return tuple(v+(w-v)*k for v,w in zip(a,b))
    white,smoke=(253,246,229),(42,39,42)
    ginger=mix((232,153,77),(156,73,29),stripe)
    tabby=mix(mix((192,155,111),(125,105,83),ease(y,180,300)),(46,38,33),stripe)
    coats=[mix(ginger,white,max(toe,bib*.89,muzzle,blaze*.5)),mix(smoke,(71,63,59),muzzle*.5),
           mix(white,(40,38,40),black),mix(white,mix(smoke,ginger,orange),black),
           mix(tabby,white,max(bib*.8,muzzle,toe*.4)),mix((229,219,202),(255,253,247),ease(y,60,290)),
           mix((55,43,40),ginger,tort),mix(mix((149,155,163),(106,111,121),stripe*.6),white,max(toe,bib,muzzle))]
    return [tuple(min(1,v*ao/255) for v in mix(c,(213,142,138),ear))+(1,) for c in coats]

def attributes(obj,palette):
    for i,label in enumerate(['Ginger','Onyx','Tuxedo','Calico','Mackerel','Snow','Tortie','Blue']):
        layer=obj.data.color_attributes.new(name=label,type='BYTE_COLOR',domain='POINT')
        layer.data.foreach_set('color_srgb',[v for row in palette for v in row[i]])
    obj.data.color_attributes.active_color_index=0
    obj.data.color_attributes.render_color_index=0

def material(obj,name,roughness):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    shader=nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=roughness
    paint=nodes.new('ShaderNodeVertexColor')
    paint.name='Coat'
    paint.layer_name='Ginger'
    paint.location=(-350,200)
    mat.node_tree.links.new(paint.outputs[0],shader.inputs['Base Color'])
    obj.data.materials.append(mat)
    for p in obj.data.polygons: p.use_smooth=True
    return mat

def pack_maps(fur,folder):
    nodes=fur.node_tree.nodes
    links=fur.node_tree.links
    shader=nodes.get('Principled BSDF')
    for index,label in enumerate(['base','normal','orm']):
        node=nodes.new('ShaderNodeTexImage')
        node.location=(-1000,370-index*350)
        node.image=bpy.data.images.load(str(folder/('fur-'+label+'.webp')))
        node.image.pack()
        if index: node.image.colorspace_settings.name='Non-Color'
        if index==0:
            mult=nodes.new('ShaderNodeMixRGB'); mult.blend_type='MULTIPLY'
            mult.location=(-120,330); mult.inputs[0].default_value=.8
            links.new(nodes['Coat'].outputs[0],mult.inputs[1])
            links.new(node.outputs[0],mult.inputs[2]); links.new(mult.outputs[0],shader.inputs['Base Color'])
        if index==1:
            normal=nodes.new('ShaderNodeNormalMap'); normal.location=(-450,-80)
            normal.inputs[0].default_value=.54
            links.new(node.outputs[0],normal.inputs[1]); links.new(normal.outputs[0],shader.inputs['Normal'])
        if index==2:
            sep=nodes.new('ShaderNodeSeparateColor'); sep.location=(-450,-340)
            links.new(node.outputs[0],sep.inputs[0]); links.new(sep.outputs[1],shader.inputs['Roughness'])
