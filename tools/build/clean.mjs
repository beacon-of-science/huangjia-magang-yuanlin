import {lstatSync,readdirSync,realpathSync,rmdirSync,unlinkSync} from 'node:fs'
import {join,relative,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=realpathSync.native(fileURLToPath(new URL('../../',import.meta.url)))
const targets={
  temp:['local/temp/vite','local/temp/vite-cache','local/temp/playwright-report',
    'local/temp/test-results','local/temp/coverage'],
  build:['dist']
}
const protectedName=/(?:^|[-_. ])(?:backups?|archives?|snapshots?|handover|exports?|renders|test-output)(?:$|[-_. ])|^\.git$|\.(?:blend\d*|bak\d*|orig|bundle|zip|7z|rar|old)$|~$/i

function inspect(path,optional=false){
  const stat=lstatSync(path,{throwIfNoEntry:!optional})
  if(!stat)return
  const name=relative(root,path)
  if(stat.isSymbolicLink()||realpathSync.native(path)!==path)throw Error(`Refusing link or redirected path: ${name}`)
  if(!stat.isFile()&&!stat.isDirectory())throw Error(`Unexpected file type: ${name}`)
  if(stat.dev!==lstatSync(root).dev)throw Error(`Refusing a mounted volume: ${name}`)
  return stat
}

function plan(target,entries){
  let path=root,stat
  // Check every ancestor before reading its children, including dangling links.
  for(const part of target.split('/')){
    path=join(path,part)
    stat=inspect(path,true)
    if(!stat)return
    if(!stat.isDirectory())throw Error(`Expected a directory: ${relative(root,path)}`)
  }
  const base=path
  function visit(path,stat){
    if(stat.isDirectory())for(const name of readdirSync(path).sort()){
      const child=join(path,name)
      if(!child.startsWith(base+sep)||protectedName.test(name))throw Error(`Refusing protected path: ${relative(root,child)}`)
      visit(child,inspect(child))
    }
    entries.push({path,stat})
  }
  visit(base,stat)
}

function clean(args){
  const [kind,option]=args
  if(!Object.hasOwn(targets,kind)||args.length>2||option!==undefined&&option!=='--dry-run'){
    throw Error('Usage: node tools/build/clean.mjs temp|build [--dry-run]')
  }
  const entries=[]
  for(const target of targets[kind])plan(target,entries)
  // Preflight the complete selection first. Never recursively remove a path
  // that could have acquired new children since the preview was assembled.
  for(const {path,stat} of entries){
    const now=inspect(path)
    if(now.dev!==stat.dev||now.ino!==stat.ino||now.isDirectory()!==stat.isDirectory()){
      throw Error(`Path changed during cleanup: ${relative(root,path)}`)
    }
    if(option)console.log(`[dry-run] ${relative(root,path)}`)
    else if(stat.isDirectory())rmdirSync(path)
    else unlinkSync(path)
  }
  const bytes=entries.reduce((sum,{stat})=>sum+(stat.isFile()?stat.size:0),0)
  console.log(`${option?'Would remove':'Removed'} ${entries.length} entries (${bytes} bytes) from ${kind} outputs`)
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{clean(process.argv.slice(2))}catch(error){console.error(error.message);process.exitCode=1}
}
