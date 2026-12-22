import test from 'node:test'
import assert from 'node:assert/strict'
import {copyFileSync,existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,realpathSync,rmSync,symlinkSync,truncateSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {checkRepository} from '../../tools/validation/check-repo.mjs'
import {createGameZip} from '../../tools/build/offline-zip.mjs'
import {archiveName,gameName,htmlLimit,sha256} from '../../tools/build/offline-game.mjs'

const app=realpathSync.native(fileURLToPath(new URL('../../',import.meta.url)))
const repo=dirname(app)
const scratch=join(app,'local/temp/check-qa')
const game=Buffer.from('<!doctype html><html><script>const demo=true</script></html>')
const archive=await createGameZip(new Map([[gameName,game],['PLAY.txt',Buffer.from('Play')]]))

function fixture(t){
  for(const part of ['local','local/temp','local/temp/check-qa']){
    const dir=join(app,part)
    if(!existsSync(dir))mkdirSync(dir)
    assert(!lstatSync(dir).isSymbolicLink()&&realpathSync.native(dir)===dir)
  }
  const dir=mkdtempSync(join(scratch,'repo-'))
  t.after(()=>{
    assert.equal(dirname(realpathSync.native(dir)),scratch)
    rmSync(dir,{recursive:true})
  })
  // Most fixtures exercise the npm package. Releases and public links live one level up.
  const rootPath=name=>join(dir,name)
  const path=name=>rootPath(join('game',name))
  const putRoot=(name,bytes='fixture')=>{
    mkdirSync(dirname(rootPath(name)),{recursive:true});writeFileSync(rootPath(name),bytes)
  }
  const put=(name,bytes)=>putRoot(join('game',name),bytes)
  const clean=(...args)=>spawnSync(process.execPath,[path('tools/build/clean.mjs'),...args],{cwd:scratch,encoding:'utf8'})
  mkdirSync(path('tools/build'),{recursive:true});copyFileSync(join(app,'tools/build/clean.mjs'),path('tools/build/clean.mjs'))
  return {dir,path,put,rootPath,putRoot,clean,errors:()=>checkRepository(dir).errors.join('\n')}
}

function project(t){
  const f=fixture(t),{put,putRoot}=f
  for(const file of ['.gitignore','.gitattributes','.github/workflows/ci.yml'])putRoot(file)
  for(const file of ['docs/CHANGELOG.md','package.json','package-lock.json',
    'tools/build/vite.config.js','data/manifests/sources.json'])put(file)
  put('tests/entry.mjs',"import '/src/core/main.js'")
  put('index.html','<script src="/src/core/main.js"></script>')
  put('src/core/main.js',`import './theme.css'
    import thing from '../world/interiors/residence-night.glb?url&inline'
    export {x} from './base.js'
    const url=new URL('../actors/assets/hero-toon.glb?inline',import.meta.url)
    const data=new URL('/data/manifests/sources.json',import.meta.url)
    const photos=import.meta.glob('./photos/{lake,gate}.jpg')
    // import './missing-in-comment.js'
  `)
  put('src/core/base.js','export const x=1')
  put('src/core/theme.css','div{background:url(./photos/lake.jpg)}')
  for(const name of ['lake','gate'])put(`src/core/photos/${name}.jpg`)
  const glb=Buffer.alloc(24);glb.write('glTF');glb.writeUInt32LE(2,4);glb.writeUInt32LE(glb.length,8)
  for(const name of ['hero-toon','herd','felines'])put(`src/actors/assets/${name}.glb`,glb)
  put('src/world/interiors/residence-night.glb',glb)
  for(const sex of ['M','F'])put(`art/characters/blender/Student${sex}.blend`,'BLENDER')
  for(const name of ['TOON','A','B','01-Face-Sculpt','02-Head-Modules','Wardrobe','Movement'])put(`art/characters/references/${name}.png`)
  putRoot('README.md',`[Download](${archiveName}) [Play](${gameName}) [Setup](game/docs/guide.md#setup) [Tool](game/docs/guide.md#npm-ci)`)
  put('docs/guide.md',`# Setup
![sample](<../../media/a (1).png> "preview")
[Back][home]
[home]: ../../README.md
[sample](../../media/a%20(1).png?raw=1)
[Game](/game/index.html) [Readme](/README.md)
## \`npm ci\`
<img
  src="../../media/a (1).png">
\`[code](absent.md)\`
~~~text
![code](absent.png)
~~~
<!-- [hidden](absent.md) -->`)
  putRoot('media/a (1).png');putRoot(gameName,game);putRoot(archiveName,archive)
  return f
}

test('a portable source copy checks real ZIP bytes without Git or local outputs',t=>{
  const {dir,put,putRoot}=project(t)
  for(const write of [putRoot,put]){
    write('local/archive/Shunde-Explorer-copy.html',game);write('dist/index.html',game)
    write('node_modules/example/README.md','[private](unavailable.md)')
  }
  const report=checkRepository(dir)
  assert.deepEqual(report.errors,[]);assert.equal(report.releaseHash,sha256(game))
  assert.equal(report.markdown,3);assert.equal(report.git,false)
  assert.deepEqual(report.dependencies['src/core/main.js'],['data/manifests/sources.json','src/actors/assets/hero-toon.glb',
    'src/core/base.js','src/core/photos/gate.jpg','src/core/photos/lake.jpg','src/core/theme.css','src/world/interiors/residence-night.glb'])
  assert(Object.keys(report.dependencies).every(name=>name.startsWith('src/')))
})

test('local instructions are optional, private and never resolve public links',t=>{
  const {put,putRoot,errors}=project(t)
  putRoot('AGENTS.md','[local](absent.md)')
  put('Agent.md','[local](absent.md)')
  put('src/actors/agents.override.md','[local](absent.md)')
  putRoot('.codex/settings.toml');put('.env.local');put('.vscode/settings.json')
  assert.equal(errors(),'')
  put('docs/guide.md','[private](../../AGENTS.md)')
  assert.match(errors(),/missing local link: AGENTS\.md/)
})

test('machine paths in source, documents and image metadata are reported without disclosing values',t=>{
  const {put,putRoot,errors}=project(t)
  const privatePath=['Z:', 'private-example', 'file'].join('/')
  put('tools/test.py',`path='${privatePath}'`)
  put('docs/private.md',['','home','private-example','folder'].join('/'))
  const chunk=Buffer.from(`File\0${privatePath}`),header=Buffer.alloc(16)
  header.writeUInt32BE(chunk.length,8);header.write('tEXt',12)
  putRoot('media/preview.png',Buffer.concat([header,chunk,Buffer.alloc(4)]))
  const result=errors()
  for(const file of ['tools/test.py','docs/private.md','media/preview.png'])assert(result.includes(file),result)
  assert(!result.includes('private-example'))
})

test('Git ignores nested local files while keeping shared sources visible',{skip:!existsSync(join(repo,'.git'))},()=>{
  const local=['AGENTS.md','agent.md','game/Agent.MD','game/src/world/Agents.override.md','game/.codex/config.toml',
    'game/.env.local','game/tests/world/residence-survey.mjs','game/src/world/map/residence-sketch.png',
    'game/src/world/map/photos/towerRise.jpg','game/tests/actors/toon-nose.mjs']
  const published=['README.md','game/.env.example','game/src/core/main.js','game/src/world/map/photos/library.jpg']
  const result=spawnSync('git',['check-ignore','--no-index','-z','--stdin'],{
    cwd:repo,encoding:'utf8',input:[...local,...published].join('\0')+'\0',windowsHide:true})
  assert.equal(result.status,0,result.stderr)
  assert.deepEqual(result.stdout.split('\0').filter(Boolean),local)
})

test('Git checks include tracked Markdown and catch incorrect ignores without modifying the index',{skip:!existsSync(join(repo,'.git'))},t=>{
  const {path,put}=fixture(t)
  put('excludes','/README.md\n/game/src/actors/assets/textiles/hair-base.webp\n')
  const env={...process.env,GIT_CONFIG_COUNT:'1',GIT_CONFIG_KEY_0:'core.excludesFile',GIT_CONFIG_VALUE_0:path('excludes')}
  const result=spawnSync(process.execPath,[join(app,'tools/validation/check-repo.mjs')],{cwd:scratch,env,encoding:'utf8',maxBuffer:4*1024*1024})
  assert.equal(result.status,1)
  for(const file of ['README.md','game/src/actors/assets/textiles/hair-base.webp'])assert(result.stderr.includes(`important file ignored by Git: ${file}`),result.stderr)
})

test('finds missing relative links, images, anchors, case mismatches and local-only paths',t=>{
  const {put,putRoot,errors}=project(t)
  put('local/backups/private.md');putRoot('local/backups/private.md')
  put('docs/deep/readme.md',`[guide](../guide.md#missing)
![broken](../../../media/lost%20image.png)
<img src="../../../media/moved.jpg">
<video src="../../../media/video.mp4" poster="../../../media/poster.png"></video>
[ref][nowhere]
[home]: ../../../readme.md
[private](../../local/backups/private.md)
[repo-private](../../../local/backups/private.md)
[outside](../../../../file.txt)`)
  const result=errors()
  for(const token of ['guide.md#missing','lost image.png','moved.jpg','video.mp4','poster.png','nowhere','readme.md','local/backups/private.md','../file.txt'])assert(result.includes(token),result)
  for(const dir of ['local','game/local'])assert(result.includes(`missing local link: ${dir}/backups/private.md`),result)
  assert(!result.includes('absent'))
})

test('checks module graph, HTML, CSS, glob members and interpolated textiles',t=>{
  const {put,errors}=project(t)
  put('src/other.js',"import './x.js';import('./y.js');new URL('./z.jpg',import.meta.url);import.meta.glob('./photos/{gate,missing}.jpg');new URL(`./textiles/${name}-${type}.webp`,import.meta.url)")
  put('index.html','<script src="/src/old.js"></script>')
  put('src/core/theme.css',"@import './gone.css'; body{background:url('./bad image.jpg')}")
  const result=errors()
  for(const token of ['x.js','y.js','z.jpg','photos/missing.jpg','textiles/hair-normal.webp','old.js','gone.css','bad image.jpg'])assert(result.includes(token),result)
})

test('keeps development entries under game and public entries at the repository root',t=>{
  const {put,putRoot,errors}=project(t)
  for(const file of ['package.json','package-lock.json','index.html','src/old.js'])putRoot(file)
  for(const file of ['README.md','media/old.png','.github/workflows/ci.yml',gameName,archiveName])put(file)
  const result=errors()
  for(const name of ['package.json','package-lock.json','index.html','src'])assert(result.includes(`unexpected root entry: ${name}`),result)
  for(const name of ['README.md','media','.github',gameName,archiveName])assert(result.includes(`unexpected game entry: game/${name}`),result)
})

test('flags unexpected entries, invalid models, oversized files and renamed release copies',t=>{
  const {rootPath,put,putRoot,errors}=project(t)
  putRoot('unexpected.txt');put('src/actors/assets/herd.glb','broken');put('art/characters/blender/StudentM.blend','version https://git-lfs.github.com/spec/v1')
  put('art/characters/references/TOON.png','');put('docs/player-copy.html',game);putRoot('media/second.zip',archive)
  put('docs/MGCollege-old.html','stale');put('docs/Shunde-Explorer-old.html','stale');putRoot('media/large.bin');truncateSync(rootPath('media/large.bin'),htmlLimit)
  const result=errors()
  for(const token of ['unexpected.txt','herd.glb','Git LFS pointer','TOON.png','player-copy.html','second.zip','Shunde-Explorer-old.html','MGCollege-old.html','oversized file'])assert(result.includes(token),result)
})

test('keeps the build config, photo index and changelog in their respective folders',t=>{
  const {put,putRoot,errors}=project(t)
  for(const file of ['vite.config.js','sources.json','CHANGELOG.md']){putRoot(file);put(file)}
  put('tools/build/vite.config.js',"import './missing-build-plugin.mjs'")
  put('data/manifests/sources.json','')
  put('docs/CHANGELOG.md','[broken](missing-release.md)')
  const result=errors()
  for(const file of ['vite.config.js','sources.json','CHANGELOG.md']){
    assert(result.includes(`unexpected root entry: ${file}`),result)
    assert(result.includes(`unexpected game entry: game/${file}`),result)
  }
  assert(result.includes('tools/build/missing-build-plugin.mjs'),result)
  assert(result.includes('missing or empty required file: game/data/manifests/sources.json'),result)
  assert(result.includes('game/docs/CHANGELOG.md:1: missing local link: game/docs/missing-release.md'),result)
})

test('checks tool and test imports, eager cycles and case-sensitive runtime paths',t=>{
  const {dir,put,errors}=project(t)
  put('src/one.js',"import './two.js'")
  put('src/two.js',"export {x} from './one.js'")
  put('tests/actors/missing.mjs',"import '../../src/One.js'")
  put('tools/export/missing.mjs',"import('./absent.mjs')")
  const result=errors()
  for(const token of ['circular import:','src/One.js','tools/export/absent.mjs'])assert(result.includes(token),result)
  put('src/two.js',"const load=()=>import('./one.js')")
  put('tests/actors/missing.mjs',"import '../../src/one.js'")
  put('tools/export/absent.mjs','export const valid=true')
  const report=checkRepository(dir)
  assert.deepEqual(report.errors,[])
  assert.deepEqual(report.dependencies['src/two.js'],['src/one.js'])
})

test('the private survey sheet is required when the local survey test is present',t=>{
  const {dir,put,errors}=project(t)
  const source='src/world/map/survey.js',sheet='src/world/map/residence-sketch.png'
  put(source,"const images=import.meta.glob('./residence-sketch.png',{eager:true})")
  const clean=checkRepository(dir)
  assert.deepEqual(clean.errors,[])
  put('tests/world/residence-survey.mjs','export const enabled=true')
  assert(errors().includes(sheet))
  put(sheet,'image')
  assert.equal(errors(),'')
  assert.deepEqual(checkRepository(dir).dependencies,clean.dependencies)
})

test('reports a release mismatch and rejects corrupt ZIP files',t=>{
  const {putRoot,errors}=project(t)
  putRoot(gameName,Buffer.concat([game,Buffer.from(' ')]));assert.match(errors(),/release mismatch/)
  putRoot(archiveName,'not an archive');assert.match(errors(),/cannot verify/)
})

test('cleanup previews and removes only named generated targets from the script root',t=>{
  const {path,put,rootPath,putRoot,clean}=fixture(t)
  const untouched=['local/backups/copy','local/archive/old','local/temp/freeform.txt','local/temp/check-qa/result.json',
    'local/temp/backups/copy','local/test-output/report','local/renders/picture.png','src/actors/assets/hero-toon.glb',gameName,archiveName]
  const publicFiles=[gameName,archiveName,'dist/index.html','local/temp/vite/deps/chunk.js']
  for(const file of publicFiles)putRoot(file)
  for(const file of [...untouched,'dist/index.html','local/temp/vite/deps/chunk.js'])put(file)
  for(const args of [[],['all'],['../dist'],['temp','--force'],['build','--dry-run','extra']])assert.notEqual(clean(...args).status,0)
  for(const [kind,target] of [['temp','local/temp/vite/deps/chunk.js'],['build','dist/index.html']]){
    const preview=clean(kind,'--dry-run')
    assert.equal(preview.status,0,preview.stderr);assert.match(preview.stdout,/dry-run/);assert(existsSync(path(target)))
    assert.equal(clean(kind).status,0);assert(!existsSync(path(target)))
    if(kind==='temp')assert(existsSync(path('dist/index.html')))
    assert.equal(clean(kind).status,0)
  }
  for(const file of untouched)assert.equal(readFileSync(path(file),'utf8'),'fixture')
  for(const file of publicFiles)assert.equal(readFileSync(rootPath(file),'utf8'),'fixture')
})

test('a backup inside a generated tree aborts the entire selection',t=>{
  const {path,put,clean}=fixture(t)
  put('local/temp/vite/first');put('local/temp/coverage/backups/source.blend')
  put('dist/index.html');put('dist/app.backup.zip')
  for(const mode of ['temp','build'])assert.notEqual(clean(mode).status,0)
  for(const file of ['local/temp/vite/first','local/temp/coverage/backups/source.blend','dist/index.html','dist/app.backup.zip'])assert(existsSync(path(file)))
})

for(const link of ['local','local/temp','local/temp/vite','local/temp/coverage/nested','dist','dist/assets/nested']){
  test(`rejects linked cleanup path ${link} including preview`,t=>{
    const {path,put,clean}=fixture(t),mode=link.startsWith('dist')?'build':'temp'
    put('guard/keep.txt');mkdirSync(dirname(path(link)),{recursive:true})
    if(link.includes('nested'))put(mode==='temp'?'local/temp/vite/safe.js':'dist/index.html')
    symlinkSync(resolve(path('guard')),path(link),process.platform==='win32'?'junction':'dir')
    for(const args of [[mode,'--dry-run'],[mode]]){
      const result=clean(...args)
      assert.notEqual(result.status,0,result.stdout);assert.match(result.stderr,/link|redirected/)
    }
    assert(existsSync(path('guard/keep.txt')))
    if(link.includes('nested'))assert(existsSync(path(mode==='temp'?'local/temp/vite/safe.js':'dist/index.html')))
  })
}
