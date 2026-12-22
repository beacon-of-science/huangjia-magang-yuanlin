import {scenicPoints,collegeGardens,locationOf} from './layout.js'
import {animalViews,fieldView,fieldViews,places,viewpoint} from './places.js'
import {hill} from '../vegetation/wish-tree.js'

// Keep both travel options, but give a building and its entrance one label slot.
const entrances={daokang:15,eastClass:39}
export const labelGroup=p=>p.site?.id??p.site??(p.number===17?22:entrances[p.key]??p.key)

// The survey anchor is on the object. Navigation ends at its accessible viewpoint.
function fieldStop({key,name,point:[x,z],anchor=[x,2,z],aliases=fieldViews[key][4]}){
  return {...fieldView(key),name,anchor,aliases,garden:true,field:true}
}

// Neither the garden plan's numbers nor the building IDs are visitor-guide codes.
export const landmarkStops=[
  ...Object.entries(animalViews).map(([key,[name,point,yaw,,aliases]])=>{
    const d=key==='herd'?7:key==='swans'?4:1.75
    return fieldStop({key,name,point,aliases,anchor:[point[0]+Math.sin(yaw)*d,key==='swans'?-.48:key==='herd'?1.65:.88,point[1]-Math.cos(yaw)*d]})
  }),
  ...scenicPoints.map(fieldStop),...collegeGardens.map(fieldStop),
  fieldStop({key:'garden',name:fieldViews.garden[0],point:fieldViews.garden[1]}),
  {...viewpoint(places[4]),key:'lake',name:places[4].name,anchor:[105,1,places[4].z+8],aliases:'景湖西阶 亲水平台 划船 中心湖',field:true,garden:true},
  fieldStop({key:'wish',name:'许愿树',point:[hill.x,hill.z],anchor:[hill.x,hill.height+6,hill.z]}),
  fieldStop({key:'avenue',name:'南方大道',point:[0,-148]}),
  ...[['furong','芙蓉亭'],['heting','荷亭'],['baiying','白莺洲'],['northSquare','北大门前广场'],['waterWorks','污水处理站']].map(([key,name])=>{
    const [x,z]=locationOf(name),pavilion=name.endsWith('亭')
    return {key,name,x,z:z+10,yaw:0,pitch:pavilion?-.19:-.07,anchor:[x,pavilion?7:2,z],field:true,garden:true}
  })
]

export function landmarkView(stop){
  return Object.hasOwn(fieldViews,stop.key)?fieldView(stop.key):stop
}
