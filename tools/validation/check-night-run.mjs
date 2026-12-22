// Read-only trailer QC. All decoded frames, audio measurements and reports stay in pipes.
import {spawnSync} from 'node:child_process'
import {statSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const usage='Usage: node tools/validation/check-night-run.mjs <trailer.mp4> [original.mp4]'
const fps=24,frame=1/fps
// The project mix targets -14.6 LUFS and -1.7 dBTP before AAC encoding.
const limits={syncSeconds:frame,targetLUFS:-14.6,toleranceLU:2,maxTruePeakDBTP:-1,silenceDB:-50,maxSilenceSeconds:.8}
const ratio=str=>{const [n,d]=String(str).split('/');return Number(n)/Number(d)}
const round=n=>Number(n.toFixed(6))

function run(command,args){
  const {error,status,stdout,stderr}=spawnSync(command,args,{windowsHide:true,encoding:'utf8',maxBuffer:32*1024*1024})
  if(error)throw error
  if(status!==0)throw Error(`${command} failed (${status})\n${stderr.trim().slice(-1800)}`)
  return {stdout,stderr}
}

function probe(file){
  if(!statSync(file).isFile())throw Error(`Not a local file: ${file}`)
  const {stdout}=run('ffprobe',['-v','error','-protocol_whitelist','file','-show_streams','-show_format','-of','json',file])
  const {streams,format}=JSON.parse(stdout)
  const videos=streams.filter(s=>s.codec_type==='video'),audios=streams.filter(s=>s.codec_type==='audio')
  if(videos.length!==1||videos[0].disposition?.attached_pic)throw Error(`Expected one video stream in ${file}`)
  return {video:videos[0],audios,seconds:Number(format.duration)}
}

function decode(file,level,args){
  return run('ffmpeg',['-hide_banner','-nostdin','-nostats','-loglevel',level,'-xerror','-err_detect','explode',
    '-protocol_whitelist','file','-copyts','-i',file,...args])
}

function picture(file,v){
  const {stdout}=decode(file,'error',['-map','0:v:0','-c:v','rawvideo','-threads:v','1','-fps_mode','passthrough',
    '-enc_time_base:v',v.time_base,'-f','framehash','-hash','sha256','pipe:1'])
  const tick=ratio(stdout.match(/^#tb 0:\s*(\d+\/\d+)/m)?.[1])
  const hashes=[]
  let start,end,irregularFrame=null
  for(const line of stdout.split(/\r?\n/)){
    if(!line||line.startsWith('#'))continue
    const [,,pts,duration,,hash]=line.split(',').map(s=>s.trim())
    const time=Number(pts)*tick
    if(!Number.isFinite(time)||!/^[a-f\d]{64}$/i.test(hash))throw Error(`Invalid decoded frame ${hashes.length} in ${file}`)
    start??=time
    end=time+(Number(duration)>0?Number(duration)*tick:1/ratio(v.avg_frame_rate))
    if(Math.abs(time-start-hashes.length*frame)>Math.min(tick*.51,frame/2)+1e-6)irregularFrame??=hashes.length
    hashes.push(hash)
  }
  if(!hashes.length)throw Error(`No video decoded in ${file}`)
  return {hashes,start,seconds:round(end-start),irregularFrame}
}

// Measure the unmodified decoded signal. Discard loudnorm's output and use only its input statistics.
function sound(file,a){
  const filters=['asetpts=PTS-STARTPTS',`aformat=sample_rates=${a.sample_rate}`,
    `silencedetect=noise=${limits.silenceDB}dB:d=${limits.maxSilenceSeconds}`,
    'astats=measure_perchannel=none:measure_overall=Number_of_samples+Peak_level',
    `loudnorm=I=${limits.targetLUFS}:TP=-1.7:LRA=8:print_format=json`]
  const {stderr}=decode(file,'info',['-map','0:a:0','-af',filters.join(','),'-f','null','-'])
  const block=stderr.match(/\{\s*"input_i"\s*:[^{}]*\}/)?.[0]
  const samples=Number(stderr.match(/Number of samples:\s*(\d+)/)?.[1])
  const peak=stderr.match(/Peak level dB:\s*(\S+)/)?.[1]
  if(!block||!peak||!(samples>0))throw Error('Incomplete audio measurements')
  const m=JSON.parse(block),silences=[]
  for(const [,end,duration] of stderr.matchAll(/silence_end:\s*(\S+)\s*\|\s*silence_duration:\s*(\S+)/g)){
    if(+duration>limits.maxSilenceSeconds)silences.push({start:round(Number(end)-Number(duration)),end:+end,duration:+duration})
  }
  return {samples,decodedSeconds:round(samples/a.sample_rate),integratedLUFS:+m.input_i,truePeakDBTP:+m.input_tp,
    samplePeakDBFS:+peak,rangeLU:+m.input_lra,silences}
}

export function checkNightRun(file,original){
  file=resolve(file)
  const {video:v,audios,seconds}=probe(file)
  if(audios.length!==1)throw Error(`Expected one audio stream, found ${audios.length}`)
  const a=audios[0],errors=[]
  const check=(ok,message)=>{if(!ok)errors.push(message)}
  const video={codec:v.codec_name,width:v.width,height:v.height,pixelFormat:v.pix_fmt,fps:ratio(v.avg_frame_rate),
    start:+v.start_time,seconds:+v.duration}
  const audio={codec:a.codec_name,channels:a.channels,layout:a.channel_layout,rateHz:+a.sample_rate,
    start:+a.start_time,seconds:+a.duration,...sound(file,a)}
  const pictures=picture(file,v)
  video.frames=pictures.hashes.length
  video.decodedSeconds=pictures.seconds
  const sync={start:round(audio.start-video.start),duration:round(audio.seconds-video.seconds),
    end:round(audio.start+audio.seconds-video.start-video.seconds),decoded:round(audio.decodedSeconds-video.decodedSeconds)}
  check(video.codec==='h264'&&audio.codec==='aac','Expected H.264 video and AAC audio')
  check(video.frames===1080&&Math.abs(seconds-45)<.001,'Expected the 45 second, 1080 frame edit')
  check(video.width===1920&&video.height===1080&&!['tt','bb','tb','bt'].includes(v.field_order),'Expected 1920x1080 progressive video')
  check(video.fps===fps&&ratio(v.r_frame_rate)===fps,'Expected 24 fps')
  check(pictures.irregularFrame===null,`Unexpected frame timestamp at frame ${pictures.irregularFrame}`)
  check(Math.abs(video.decodedSeconds-video.frames/fps)<frame/2,'Decoded video length differs from the 24 fps frame count')
  check(Math.abs(pictures.start-video.start)<1e-5,'Video start does not match first decoded timestamp')
  check(!v.nb_frames||+v.nb_frames===video.frames,'Decoded frame count differs from metadata')
  check(audio.channels===2&&(!audio.layout||audio.layout==='stereo')&&audio.rateHz===48000,'Expected 48 kHz stereo audio')
  for(const [name,stream] of Object.entries({video,audio})){
    check(stream.seconds>0&&Math.abs(stream.seconds-stream.decodedSeconds)<=limits.syncSeconds+1e-6,'Invalid or incomplete '+name+' duration')
    check(Math.abs(seconds-stream.seconds)<=limits.syncSeconds+1e-6,'Container duration differs from '+name)
  }
  for(const [key,value] of Object.entries(sync))check(Math.abs(value)<=limits.syncSeconds+1e-6,`A/V ${key} mismatch exceeds one frame`)
  check(Math.abs(audio.integratedLUFS-limits.targetLUFS)<=limits.toleranceLU+1e-6,'Integrated loudness outside target range')
  check(Number.isFinite(audio.truePeakDBTP)&&audio.truePeakDBTP<=limits.maxTruePeakDBTP,'True peak above limit or unavailable')
  check(Number.isFinite(audio.samplePeakDBFS)&&Number.isFinite(audio.rangeLU),'Invalid sample peak or loudness range')
  check(!audio.silences.length,'Silence exceeds 0.8 seconds')
  let comparison
  if(original){
    const reference=resolve(original),old=probe(reference).video,baseline=picture(reference,old)
    const sameFormat=['width','height','pix_fmt'].every(k=>old[k]===v[k])
    const common=Math.min(video.frames,baseline.hashes.length)
    let i=0
    while(sameFormat&&i<common&&pictures.hashes[i]===baseline.hashes[i])i++
    const match=sameFormat&&i===video.frames&&i===baseline.hashes.length
    comparison={reference,method:'decoded-frame-sha256',referenceFrames:baseline.hashes.length,sameFormat,match,
      firstDifferentFrame:match?null:i,firstDifferenceSeconds:match?null:round(i/fps)}
    check(match,'Decoded pictures differ from the reference')
  }
  return {ok:!errors.length,file,seconds,video,audio,audioMinusVideoSeconds:sync,comparison,limits,errors}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2)
  if(args.length===1&&args[0]==='--help')console.log(usage+'\nCheck 1080p24, stereo 48 kHz, full decode, timestamps and audio levels.\nThe optional original enables exact frame-by-frame pixel comparison.\n'+JSON.stringify(limits))
  else if(args.length<1||args.length>2){console.error(usage);process.exitCode=2}
  else try{
    const report=checkNightRun(...args)
    console.log(JSON.stringify(report,null,2))
    if(!report.ok)process.exitCode=1
  }catch(error){console.error(JSON.stringify({ok:false,errors:[error.message]}));process.exitCode=1}
}
