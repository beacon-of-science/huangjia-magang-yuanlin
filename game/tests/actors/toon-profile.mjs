// node tests/actors/toon-profile.mjs
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'

const renders=new URL('../../local/renders/',import.meta.url)
const output=new URL('toon/jaw/',renders)
const names=['../../art/characters/references/TOON.png','../../../local/renders/toon/jaw/head-male.png','toon/head-male.png',
  '../../../local/renders/toon/jaw/head-female.png','toon/head-female.png']
await mkdir(output,{recursive:true})

// Coordinates in the master captures. Origin is nose-tip X and pupil Y.
// Both game columns use exactly the same transform to preserve contour changes.
const portraits=[
  {label:'男生',letter:'A',ref:[1421,235],game:[1785,332],ratio:1.20,view:[-379,-196,480,452]},
  {label:'女生',letter:'B',ref:[1454,709],game:[1781,371],ratio:1.22,view:[-402,-189,480,452]}
]
const details=[
  {sex:0,label:'下頜',view:[-216,38,250,140]},
  {sex:0,label:'耳部',view:[-254,-27,168,112]},
  {sex:0,label:'鼻部',view:[-100,-8,144,96]},
  {sex:1,label:'下頜',view:[-216,38,250,140]},
  {sex:1,label:'耳部',view:[-254,-27,168,112]}
]
const sheets=[
  {title:'角色側臉比對',file:'profile.png',rows:portraits.map(({view},sex)=>({view,sex}))},
  {title:'側臉局部放大',file:'profile-detail.png',rows:details}
]

const sources=[]
for(const [index,name] of names.entries()){
  const bytes=await readFile(new URL(name,renders)),image=PNG.sync.read(bytes)
  const [width,height]=index?[1920,760]:[1536,1024]
  assert.equal(image.width*height,image.height*width,`Unexpected framing in ${name}`)
  sources.push({image,scale:image.width/width,src:'data:image/png;base64,'+bytes.toString('base64')})
}

function crops({sex,view}){
  const {ref,game}=portraits[sex], [dx,dy,w,h]=view
  return [0,1+sex*2,2+sex*2].map(id=>{
    const [ax,ay]=id?game:ref,ratio=id?portraits[sex].ratio:1
    const x=ax+dx*ratio,y=ay+dy*ratio
    const [left,top,right,bottom]=id?[1280,0,1920,760]:sex?[1050,516,1536,992]:[1036,29,1536,500]
    assert(x>=left&&y>=top&&x+w*ratio<=right&&y+h*ratio<=bottom,`Crop leaves profile in ${names[id]}`)
    return {id,rect:[x,y,w*ratio,h*ratio].map(v=>v*sources[id].scale)}
  })
}

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',args:['--force-color-profile=srgb']})
try{
  const page=await browser.newPage()
  await page.evaluate(async src=>{
    window.photos=await Promise.all(src.map(async url=>{
      const im=new Image();im.src=url;await im.decode();return im
    }))
  },sources.map(s=>s.src))
  for(const [index,sheet] of sheets.entries()){
    const rows=sheet.rows.map(row=>({...row,person:portraits[row.sex].label,letter:portraits[row.sex].letter,cells:crops(row)}))
    const {data,placed}=await page.evaluate(({title,index,rows})=>{
      const gutter=20,col=600,left=144,margin=46,start=210,space=index?16:30
      const width=left+3*col+2*gutter+margin
      const heights=rows.map(r=>Math.round(col*r.view[3]/r.view[2]))
      const height=start+heights.reduce((a,b)=>a+b,0)+(rows.length-1)*space+70
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height
      const c=canvas.getContext('2d',{alpha:false,colorSpace:'srgb'}),placed=[]
      const ink='#142f31',teal='#10675e',muted='#536d6c',paper='#fafbf9',rule='#bfd1ca'
      const sans='"Microsoft JhengHei", "Microsoft YaHei", sans-serif'
      function text(str,x,y,size,color=ink,weight=600,align='left',font=sans){
        c.fillStyle=color;c.font=`${weight} ${size}px ${font}`;c.textAlign=align;c.textBaseline='middle'
        c.fillText(str,x,y)
      }
      function line(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
      line(0,0,width,height,paper)
      line(margin,40,7,62,teal)
      text(title,margin+29,71,46,ink,700)
      text('SHUNDE EXPLORER',width-margin-178,71,23,teal,700,'right','Arial')
      line(width-margin-148,55,2,32,rule)
      text(`0${index+1}  /  02`,width-margin,71,24,muted,600,'right','Consolas')
      for(const [j,caption] of ['設計參考','修正前','修正後'].entries()){
        const x=left+j*(col+gutter)
        line(x,137,col,3,j===2?teal:rule)
        text(caption,x+col/2,175,30,j===2?teal:ink,700,'center')
      }
      let y=start
      for(const [i,row] of rows.entries()){
        const h=heights[i],cy=y+h/2,center=(margin+left-20)/2
        if(i&&rows[i-1].sex!==row.sex)line(margin,y-space/2-1,width-margin*2,2,rule)
        if(index){
          text(row.person,center,cy-24,21,muted,500,'center')
          text(row.label,center,cy+17,28,teal,700,'center')
        }else{
          text(row.letter,center,cy-28,40,teal,700,'center','Arial')
          text(row.person,center,cy+22,25,ink,700,'center')
        }
        for(const [j,cell] of row.cells.entries()){
          const x=left+j*(col+gutter)
          c.drawImage(window.photos[cell.id],...cell.rect,x,y,col,h)
          placed.push({...cell,x,y,w:col,h})
          if(!index){
            const eye=y+Math.round(-row.view[1]*col/row.view[2])
            line(x-8,eye-1,8,2,teal);line(x+col,eye-1,8,2,teal)
          }
        }
        y+=h+space
      }
      text(index?'同一部位的修正前後採用相同倍率，保留原圖明暗。':'以眼睛高度與鼻尖為基準，修正前後採相同取景範圍。',left,height-36,20,muted,500)
      text('南方醫科大學順德校區',width-margin,height-36,20,muted,500,'right')
      return {data:canvas.toDataURL('image/png'),placed}
    },{title:sheet.title,index,rows})
    const buffer=Buffer.from(data.split(',')[1],'base64'),image=PNG.sync.read(buffer)
    // Compare sampled output pixels with their corresponding source locations,
    // allowing for interpolation at edges. Never adjust exposure or recolour.
    for(const {id,rect:[sx,sy,sw,sh],x,y,w,h} of placed){
      const src=sources[id].image
      let n=0,error=0,low=255,high=0
      for(let j=4;j<h;j+=9)for(let i=4;i<w;i+=9){
        const u=Math.floor(sx+(i+.5)*sw/w),v=Math.floor(sy+(j+.5)*sh/h)
        const a=4*(v*src.width+u),b=4*((y+j)*image.width+x+i)
        for(let k=0;k<3;k++){
          const value=image.data[b+k];low=Math.min(low,value);high=Math.max(high,value)
          error+=Math.abs(value-src.data[a+k]);n++
        }
      }
      assert(high-low>80&&error/n<5,`${sheet.file}: check crop and brightness of ${names[id]}`)
    }
    const target=new URL(sheet.file,output)
    await writeFile(target,buffer)
    console.log(`${fileURLToPath(target)}  ${image.width} x ${image.height}  ${placed.length} crops checked`)
  }
}finally{await browser.close()}
