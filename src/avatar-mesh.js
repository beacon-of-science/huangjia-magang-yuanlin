import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const geometries=new Map(),fabric=new T.MeshLambertMaterial({vertexColors:true})
const oval=new T.SphereGeometry(1,12,8),small=new T.SphereGeometry(1,8,5)
const up=new T.Vector3(0,1,0),origin=new T.Vector3(),unit=new T.Vector3(1,1,1)

export const tint=(a,b,u)=>new T.Color(a).lerp(new T.Color(b),u).getHex()

export function joint(parent,name,x=0,y=0,z=0){
  const g=new T.Group()
  g.name=name;g.position.set(x,y,z);parent.add(g)
  return g
}

// Cross sections run bottom to top: [y, half width, half depth, z, x, tint].
// Exponents below one make squarer profiles for cloth, soles and bag panels.
function shell(rows,n,exponent){
  const positions=[],indices=[],paint=[]
  const shape=a=>Math.sign(a)*Math.abs(a)**exponent
  for(const [y,w,d,z=0,x=0,c] of rows){
    const base=positions.length/3
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n
      positions.push(x+w*shape(Math.cos(a)),y,z+d*shape(Math.sin(a)))
      paint.push(c)
      if(base){
        const l=base+i,r=base+(i+1)%n
        indices.push(l-n,l,r-n,r-n,l,r)
      }
    }
  }
  for(const end of [0,1]){
    const start=end*(rows.length-1)*n,cap=positions.length/3
    positions.push(...positions.slice(start*3,(start+n)*3))
    paint.push(...paint.slice(start,start+n))
    for(let i=1;i<n-1;i++)indices.push(cap,cap+i+end,cap+i+1-end)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setIndex(indices);geometry.computeVertexNormals()
  return {geo:geometry,paint}
}

// Sample a patch once, welding the seam on closed rings. The optional fourth
// coordinate paints the surface without adding another material or draw call.
function patch(cols,rows,point,wrap,reverse){
  const positions=[],indices=[],paint=[],width=wrap?cols:cols+1
  for(let j=0;j<=rows;j++)for(let i=0;i<width;i++){
    const [x,y,z,c]=point(i/cols,j/rows,i,j)
    positions.push(x,y,z);paint.push(c)
    if(j&&i<cols){
      const a=j*width+i,b=j*width+(i+1)%width
      indices.push(a-width,a,b-width,b-width,a,b)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(reverse?indices.reverse():indices);geo.computeVertexNormals()
  return {geo,paint}
}

// Tapered elliptical sections perpendicular to the path. Keep a consistent
// depth axis on bends so the broad side of a lock or strap does not twist.
function sweep(points,depth){
  const path=points.map(p=>new T.Vector3(...p)),axis=new T.Vector3(...depth)
  const frames=path.map((p,i)=>{
    const along=path[Math.min(path.length-1,i+1)].clone().sub(path[Math.max(0,i-1)]).normalize()
    const across=new T.Vector3().crossVectors(along,axis).normalize()
    return [across,across.clone().cross(along)]
  })
  return (u,v,i,j)=>{
    const [a,b]=frames[j],[,,,w,d=w,c]=points[j],angle=u*2*Math.PI
    const p=path[j].clone().addScaledVector(a,w*Math.cos(angle)).addScaledVector(b,d*Math.sin(angle))
    return [p.x,p.y,p.z,typeof c==='function'?c(u):c]
  }
}

// Keep one indexed, vertex-coloured mesh per moving part. No UVs, materials
// or temporary Three objects per detail survive the first assembly.
function assemble(draw){
  const positions=[],normals=[],colors=[],indices=[]
  const transform=new T.Matrix4(),normal=new T.Matrix3(),v=new T.Vector3(),color=new T.Color()
  let blink
  function add(c,geo,pos=origin,rotation=null,scale=unit,paint){
    transform.compose(pos,rotation?.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...(rotation||[]))),scale)
    normal.getNormalMatrix(transform);color.set(c)
    const offset=positions.length/3,{position,normal:n}=geo.attributes
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(transform);positions.push(v.x,v.y,v.z)
      v.fromBufferAttribute(n,i).applyNormalMatrix(normal);normals.push(v.x,v.y,v.z)
      if(paint)color.set(paint[i]??c)
      colors.push(color.r,color.g,color.b)
    }
    if(geo.index)for(const i of geo.index.array)indices.push(offset+i)
    else for(let i=0;i<position.count;i++)indices.push(offset+i)
  }
  function surface(c,cols,rows,point,wrap=false,reverse=false){
    const {geo,paint}=patch(cols,rows,point,wrap,reverse)
    add(c,geo,origin,null,unit,paint)
  }
  draw({
    add,surface,
    strand(c,points,n=7,depth=[0,0,1]){
      surface(c,n,points.length-1,sweep(points,depth),true)
    },
    eyelid(close,drawEye){
      const start=positions.length
      drawEye()
      blink??=[]
      for(let i=start;i<positions.length;i+=3){
        const [dy,dz]=close(positions[i],positions[i+1])
        blink.push([i,dy,dz])
      }
    },
    loft(c,rows,n=12,exponent=1){
      const {geo,paint}=shell(rows,n,exponent)
      add(c,geo,origin,null,unit,paint)
    },
    egg(c,x,y,z,w,h,d,rot){
      add(c,Math.max(w,h,d)>.105?oval:small,new T.Vector3(x,y,z),rot,new T.Vector3(w,h,d))
    },
    block(c,x,y,z,w,h,d,r=0,rot){
      add(c,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),new T.Vector3(x,y,z),rot)
    },
    line(c,a,b,r,base=r,n=8){
      const from=new T.Vector3(...a),delta=new T.Vector3(...b).sub(from)
      add(c,new T.CylinderGeometry(r,base,delta.length(),n),from.addScaledVector(delta,.5),
        new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
    }
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  if(blink){
    const offsets=new Float32Array(positions.length)
    for(const [i,y,z] of blink){offsets[i+1]=y;offsets[i+2]=z}
    geometry.morphTargetsRelative=true
    geometry.morphAttributes.position=[new T.BufferAttribute(offsets,3)]
    geometry.morphAttributes.position[0].name='Blink'
  }
  geometry.setIndex(indices)
  return geometry
}

export function geometry(key,draw){
  if(!geometries.has(key))geometries.set(key,assemble(draw))
  return geometries.get(key)
}

export function part(parent,key,draw,material=fabric){
  const mesh=new T.Mesh(geometry(key,draw),material)
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
}
