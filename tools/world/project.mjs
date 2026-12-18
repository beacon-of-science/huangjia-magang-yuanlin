import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const {elements}=JSON.parse(readFileSync(process.argv[2]||'data/maps/shunde-osm.json','utf8'))
const byType=type=>new Map(elements.filter(e=>e.type===type).map(e=>[e.id,e]))
const nodes=byType('node'),ways=byType('way'),relations=byType('relation')
const origin=[113.2237155,22.793]
// WGS84 tangent plane. X points west, Z north, Y up. All distances in metres.
const rad=Math.PI/180,lat=origin[1]*rad,e2=.00669437999014,g=1-e2*Math.sin(lat)**2
const sx=6378137*rad*Math.cos(lat)/Math.sqrt(g),sz=6378137*rad*(1-e2)/g**1.5
const round=v=>Math.round(v*100)/100
const project=id=>{const n=nodes.get(id);return [round((origin[0]-n.lon)*sx),round((n.lat-origin[1])*sz)]}
const ring=ids=>{
  assert.equal(ids[0],ids.at(-1),'Unclosed footprint')
  return ids.slice(0,-1).map(project)
}
function polygon(id){
  const members=relations.get(id).members
  const pending=members.filter(m=>m.role==='outer').map(m=>ways.get(m.ref).nodes.slice())
  const rings=[]
  while(pending.length){
    const ids=pending.shift()
    while(ids[0]!==ids.at(-1)){
    const end=ids.at(-1),i=pending.findIndex(line=>line[0]===end||line.at(-1)===end)
    assert.notEqual(i,-1,'Missing multipolygon segment')
    const [line]=pending.splice(i,1)
    if(line[0]!==end)line.reverse()
      ids.push(...line.slice(1))
    }
    rings.push(ring(ids))
  }
  return rings.map(ringPoints=>({id,ring:ringPoints,holes:members.filter(m=>m.role==='inner').map(m=>ring(ways.get(m.ref).nodes))}))
}
const footprints=[22070477,22070478].flatMap(polygon),roads=[],fields=[],parks=[]
const area=id=>ring(ways.get(id).nodes)
const boundary=area(202121397)
for(const {id,nodes:ids,tags:t={}} of ways.values()){
  if(t.building)footprints.push({id,ring:ring(ids),holes:[]})
  if(t.sport||t.leisure==='swimming_pool')fields.push({id,kind:t.sport||'pool',ring:ring(ids)})
  if(t.landuse||t.leisure==='park')parks.push({id,kind:t.landuse||'park',ring:ring(ids)})
  if(!['footway','path','residential'].includes(t.highway))continue
  const foot=t.highway!=='residential'
  const width=foot?(id===1580045775?5.8:3.8):t.name==='南方大道'?12:t.name?9:6
  roads.push({id,name:t.name||'',foot,width,bridge:!!t.bridge,points:ids.map(project)})
}
for(const block of footprints){
  const tags=(ways.get(block.id)||relations.get(block.id)).tags
  block.name=tags.name||'';block.type=tags.building
  if(tags.height)block.height=Number.parseFloat(tags.height)
  if(tags['building:levels'])block.levels=Number(tags['building:levels'])
}
const water=[...polygon(22069852),{id:1580069573,ring:area(1580069573),holes:[]}]
const points=Array.from(nodes.values()).filter(n=>n.tags?.name&&!n.tags.highway).map(n=>({id:n.id,name:n.tags.name,point:project(n.id)}))
const data={source:'© OpenStreetMap contributors, https://www.openstreetmap.org/copyright',license:'ODbL 1.0 https://opendatacommons.org/licenses/odbl/1-0/',
  origin,sx,sz,boundary,gate:area(1580039819),plaza:area(1580039825),footprints,water,roads,fields,parks,points}
console.log('buildings',footprints.length,'roads',roads.length,'bridges',roads.filter(r=>r.bridge).length,'fields',fields.length,'lake vertices',water[0].ring.length)
writeFileSync('src/world/map/campus.json',JSON.stringify(data))
