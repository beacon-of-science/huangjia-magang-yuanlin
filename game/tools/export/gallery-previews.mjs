import {execFileSync} from 'node:child_process'
import {mkdirSync,readdirSync,statSync} from 'node:fs'
import {basename,extname,join} from 'node:path'

const root='../local/renders/campus',folder='../media/previews'
const frames=readdirSync(root).filter(name=>/^(Shunde|Chunfeng)-.+\.png$/.test(name)&&name!=='Chunfeng-match.png')
const references=['project-11.jpg','flag-00.jpeg','track-00.png','plan-01.jpg']
mkdirSync(folder,{recursive:true})
let bytes=0
for(const file of [...frames,...references.map(name=>join('references',name))]){
  const input=file.startsWith('references')?join('art/campus/references/field',basename(file)):join(root,file),target=join(folder,basename(file,extname(file))+'.webp')
  if((statSync(target,{throwIfNoEntry:false})?.mtimeMs??0)<statSync(input).mtimeMs){
    execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',input,'-frames:v','1',
      '-vf',"scale='min(1024,iw)':-2:flags=lanczos",'-c:v','libwebp','-quality','78',target])
  }
  bytes+=statSync(target).size
}
console.log('Gallery previews:',frames.length,'views,',references.length,'references,',bytes,'bytes')
