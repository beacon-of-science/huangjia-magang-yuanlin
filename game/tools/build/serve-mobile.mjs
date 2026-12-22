import {createServer} from 'node:http'
import {BlockList} from 'node:net'
import {networkInterfaces} from 'node:os'
import {lstatSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gameName,repoRoot,validateOfflineHtml} from './offline-game.mjs'

const local=new BlockList()
for(const [network,bits] of [['10.0.0.0',8],['172.16.0.0',12],['192.168.0.0',16]])local.addSubnet(network,bits)
const interfaces=Object.values(networkInterfaces()).flat().filter(ip=>
  ip.family==='IPv4'&&!ip.internal&&ip.cidr&&local.check(ip.address))
const host=process.argv[2]|| (interfaces.length===1?interfaces[0].address:null)
const selected=interfaces.find(ip=>ip.address===host)
if(!selected)throw Error('Choose a LAN address: node tools/build/serve-mobile.mjs <IPv4> ('+interfaces.map(ip=>ip.address).join(', ')+')')
const port=Number(process.argv[3]||4178)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Choose a port between 1024 and 65535')
const peers=new BlockList()
peers.addSubnet(host,Math.max(24,Number(selected.cidr.split('/')[1])))

// Serve a validated in-memory snapshot. No request path is resolved on disk.
const file=join(repoRoot,gameName)
if(!lstatSync(file).isFile())throw Error('Expected a regular file: '+gameName)
const game=readFileSync(file),build=validateOfflineHtml(game)
const server=createServer((req,res)=>{
  if(!peers.check(req.socket.remoteAddress)||req.headers.host!==`${host}:${port}`)return res.writeHead(403).end()
  if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,{Allow:'GET, HEAD'}).end()
  if(req.url==='/favicon.ico')return res.writeHead(204).end()
  if(req.url!=='/')return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':game.length,
    'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'})
  res.end(req.method==='GET'?game:undefined)
})
server.listen(port,host,()=>{
  console.log(`http://${host}:${port}/  offline-${build.sha256.slice(0,12)}  (Ctrl+C to stop, expires after 2 hours)`)
  setTimeout(()=>server.close(),2*60*60*1000).unref()
})
