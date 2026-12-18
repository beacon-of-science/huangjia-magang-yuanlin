import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync,writeFileSync } from 'node:fs'
import {gzipSync} from 'node:zlib'

const notices = ['three','lucide','ngraph.graph','ngraph.path','ngraph.events','cannon-es'].map(name=>readFileSync(new URL(`./node_modules/${name}/LICENSE`,import.meta.url),'utf8')).join('\n')
export default defineConfig({build:{outDir:'dist-character'},plugins:[viteSingleFile(),{
  name:'licenses',apply:'build',
  transformIndexHtml(html){return html.replace('</body>',`<!--\n${notices}\n-->\n</body>`)},
  closeBundle(){
    let html=readFileSync('dist-character/index.html','utf8').replace(/\r+\n/g,'\n')
    for(const name of ['hero-toon','herd','felines']){
      const src=readFileSync(`src/${name}.glb`)
      const raw='data:model/gltf-binary;base64,'+src.toString('base64')
      if(!html.includes(raw))throw Error('GLB not embedded: '+name)
      html=html.replace(raw,'data:application/gzip;base64,'+gzipSync(src,{level:9}).toString('base64'))
    }
    if(Buffer.byteLength(html)>=100_000_000)throw Error('Single-file release must be smaller than 100 MB')
    writeFileSync('dist-character/index.html',html)
    writeFileSync('Shunde-Explorer-Character-Remastered.html',html)
  }
}]})
