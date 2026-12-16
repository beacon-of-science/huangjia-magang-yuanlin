import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const geometries=new Map(),fabric=new T.MeshLambertMaterial({vertexColors:true})
const oval=new T.SphereGeometry(1,12,8),small=new T.SphereGeometry(1,8,5)
const up=new T.Vector3(0,1,0),origin=new T.Vector3(),unit=new T.Vector3(1,1,1)

export function joint(parent,name,x=0,y=0,z=0){
  const g=new T.Group()
  g.name=name;g.position.set(x,y,z);parent.add(g)
  return g
}

// Cross sections run bottom to top: [y, half width, half depth, z, x].
// Exponents below one make squarer profiles for cloth, soles and bag panels.
function shell(rows,n,exponent){
  const positions=[],indices=[]
  const shape=a=>Math.sign(a)*Math.abs(a)**exponent
  for(const [y,w,d,z=0,x=0] of rows){
    const base=positions.length/3
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n
      positions.push(x+w*shape(Math.cos(a)),y,z+d*shape(Math.sin(a)))
      if(base){
        const l=base+i,r=base+(i+1)%n
        indices.push(l-n,l,r-n,r-n,l,r)
      }
    }
  }
  for(const end of [0,1]){
    const start=end*(rows.length-1)*n,cap=positions.length/3
    positions.push(...positions.slice(start*3,(start+n)*3))
    for(let i=1;i<n-1;i++)indices.push(cap,cap+i+end,cap+i+1-end)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setIndex(indices);geometry.computeVertexNormals()
  return geometry
}

// Keep one indexed, vertex-coloured mesh per moving part. No UVs, materials
// or temporary Three objects per detail survive the first assembly.
function assemble(draw){
  const positions=[],normals=[],colors=[],indices=[]
  const transform=new T.Matrix4(),normal=new T.Matrix3(),v=new T.Vector3(),color=new T.Color()
  function add(c,geo,pos=origin,rotation=null,scale=unit){
    transform.compose(pos,rotation?.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...(rotation||[]))),scale)
    normal.getNormalMatrix(transform);color.set(c)
    const offset=positions.length/3,{position,normal:n}=geo.attributes
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(transform);positions.push(v.x,v.y,v.z)
      v.fromBufferAttribute(n,i).applyNormalMatrix(normal);normals.push(v.x,v.y,v.z)
      colors.push(color.r,color.g,color.b)
    }
    if(geo.index)for(const i of geo.index.array)indices.push(offset+i)
    else for(let i=0;i<position.count;i++)indices.push(offset+i)
  }
  draw({
    add,
    loft(c,rows,n=12,exponent=1){add(c,shell(rows,n,exponent))},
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
