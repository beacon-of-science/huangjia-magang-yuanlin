import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Scene 06, back face: the relief sits clear of the curb on two short feet.
export async function deyueSurfaces(lotusImage,slateImage){
  const load=new T.TextureLoader()
  const [lotus,slate]=await Promise.all([lotusImage,slateImage].map(src=>load.loadAsync(src)))
  for(const map of [lotus,slate]){map.colorSpace=T.SRGBColorSpace;map.anisotropy=8}
  lotus.name='Deyue_8719290_Lotus';slate.name='Deyue_8719290_Slate'
  slate.wrapS=slate.wrapT=T.MirroredRepeatWrapping
  return {lotus:new T.MeshStandardMaterial({map:lotus,bumpMap:lotus,bumpScale:.022,roughness:.82,side:T.DoubleSide}),
    slate:new T.MeshStandardMaterial({map:slate,bumpMap:slate,bumpScale:.009,roughness:.92})}
}

export function deyueDeck(k,path,at,yaw,stone){
  const {length,width}=path,segments=12,step=length/segments,half=width/2
  const positions=[],uv=[],indices=[],carvings=[]
  for(let i=0;i<=segments*3;i++){
    const t=i/(segments*3),n=2*i
    for(const s of [-1,1]){
      positions.push(...at(t,.114,s*half));uv.push(t*length/2.12,(s+1)*half/1.39)
    }
    if(i)indices.push(n-2,n,n+1,n-2,n+1,n-1)
  }
  const surface=new T.BufferGeometry()
  surface.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2));surface.setIndex(indices);surface.computeVertexNormals()
  k.mesh(surface,stone.slate,0,0,0,false).name='Deyue_BlueStone'
  const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw)
  for(const s of [-1,1]){
    const edge=s*(half-.226)
    for(let j=0;j<=segments;j++){
      const t=j/segments,p=at(t,0,edge),rot=[0,yaw,0]
      for(const [y,w,h,c] of [[.722,.246,.946,0xcac9bf],[1.17,.282,.065,0xb0afa5],[1.238,.242,.076,0xe2ded3],
        [1.397,.308,.254,0xd9d7ce],[1.535,.286,.025,0xe5e3d9]])k.box(c,p[0],p[1]+y,p[2],w,h,w,rot)
      for(const dir of [-1,1]){
        k.box(0xb6b4a7,...at(t,1.397,edge+dir*.155),.214,.153,.01,rot)
        k.box(0xd2d1c3,...at(t,1.388,edge+dir*.16),.19,.127,.009,rot)
      }
      if(j===segments)break
      const v=(j+1)/segments,mid=(t+v)/2,dy=at(v,0,0)[1]-p[1],slope=Math.atan2(dy,step)
      const q=turn.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),slope))
      const span=Math.hypot(step,dy)
      const course=(y,h,d,c,offset=0,cut=0)=>k.box(c,...at(mid,y,edge+offset),span-cut,h,d,q)
      course(.197,.176,.526,0x98988f);course(.293,.043,.544,0xdbd6ca)
      course(.121,.038,.256,0x777979,-s*.396)
      course(.527,.096,.179,0xbcb9a9,0,.193);course(.577,.035,.202,0xdad6cb,0,.21)
      course(.812,.449,.135,0xbab7ac,0,.18);course(1.076,.114,.184,0xe3dfd2,0,.178)
      for(const dir of [-1,1]){
        k.box(0xbab7ad,...at(mid+dir*.385/segments,.389,edge),.156,.17,.172,q)
        const face=new T.PlaneGeometry(span-.247,.445).applyQuaternion(q)
        face.translate(...at(mid,.812,edge+dir*.071));carvings.push(face)
      }
      const [x,y,z]=at(mid,0,edge)
      k.wall(x,z,step+.01,.29,1.24,y,yaw)
    }
  }
  k.mesh(mergeGeometries(carvings),stone.lotus,0,0,0,false).name='Deyue_CarvedLotus'
}
