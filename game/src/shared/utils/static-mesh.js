import * as T from 'three'

// Blender and the game must agree on the order and transforms of the source boxes.
export function geometryKey(m){
  let h=2166136261
  for(const n of new Uint32Array(m.instanceMatrix.array.buffer))h=Math.imul(h^n,16777619)
  return (h>>>0).toString(16)
}

export function bake(m,mat,ao){
  const a=m.geometry.attributes.position,n=a.count*m.count,base=m.geometry.index
  const positions=new Float32Array(n*3),colors=new Uint8Array(n*3)
  const ix=[],v=new T.Vector3(),c=new T.Color(),matrix=new T.Matrix4()
  for(let i=0;i<m.count;i++){
    m.getMatrixAt(i,matrix);m.getColorAt(i,c)
    const start=i*a.count
    for(let j=0;j<a.count;j++){
      const offset=3*(start+j)
      v.fromBufferAttribute(a,j).applyMatrix4(matrix).toArray(positions,offset)
      const brightness=ao ? 255*.57+.43*ao.charCodeAt(start+j) : 255
      colors[offset]=Math.round(c.r*brightness);colors[offset+1]=Math.round(c.g*brightness);colors[offset+2]=Math.round(c.b*brightness)
    }
    if(base)for(const t of base.array)ix.push(start+t)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(positions,3));geo.setAttribute('color',new T.BufferAttribute(colors,3,true))
  if(ix.length)geo.setIndex(ix)
  geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,mat);mesh.userData={...m.userData}
  if(m.userData.zone)mesh.userData.geometryKey=geometryKey(m)
  mesh.name=`${m.userData.zone||'Details'}_${m.geometry.type}`
  mesh.castShadow=m.castShadow;mesh.receiveShadow=m.receiveShadow
  return mesh
}

export function applyOcclusion(scene,lightmaps){
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  for(const m of [...scene.children]){
    const data=lightmaps[m.userData.zone]
    if(!data||!m.isInstancedMesh||m.geometry.type!=='BoxGeometry')continue
    const ao=atob(data.occlusion)
    if(data.geometryKey!==geometryKey(m)||ao.length!==m.count*m.geometry.attributes.position.count){
      console.warn('Stale Blender bake',m.userData.zone);continue
    }
    scene.add(bake(m,mat,ao));scene.remove(m);m.dispose()
  }
}
