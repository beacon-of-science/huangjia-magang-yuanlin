import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {PNG} from 'pngjs'

// Play the middle shot at half speed so the top and bottom of each stroke are visible.
const shots=[['05',24],['07',12],['08',24]]
const file='../local/renders/campus/Cycling.mp4'
const input=[]
for(const [code,rate] of shots){
  let last
  for(let i=1;i<=48;i++){
    const path=`local/test-output/ride-${code}-${String(i).padStart(4,'0')}.png`
    const {width,height,data}=PNG.sync.read(readFileSync(path))
    assert.equal(width,1280);assert.equal(height,720)
    const patch=[]
    for(let y=180;y<650;y+=8)for(let x=400;x<880;x+=8)patch.push(data[4*(width*y+x)])
    assert(Math.max(...patch)-Math.min(...patch)>100,`${path} has no visible subject`)
    if(last)assert(patch.some((v,j)=>Math.abs(last[j]-v)>40),`${path} is frozen`)
    last=patch
  }
  input.push('-framerate',String(rate),'-start_number','1','-i',`local/test-output/ride-${code}-%04d.png`)
}
const filters=shots.map((_,i)=>`[${i}:v]trim=end_frame=48,setpts=PTS-STARTPTS,fps=24[v${i}]`)
filters.push('[v0][v1][v2]concat=n=3:v=1:a=0[out]')
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y',...input,'-filter_complex',filters.join(';'),'-map','[out]',
  '-c:v','libx264','-preset','medium','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart',file],{stdio:'inherit'})
const {streams:[video]}=JSON.parse(execFileSync('ffprobe',['-loglevel','error','-select_streams','v:0','-show_entries',
  'stream=width,height,nb_frames,duration,avg_frame_rate','-of','json',file]))
assert.equal(+video.nb_frames,192);assert.equal(+video.duration,8)
console.log(file,video)
