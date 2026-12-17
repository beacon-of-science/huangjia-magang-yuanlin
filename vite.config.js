import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync,writeFileSync } from 'node:fs'

const notices = ['three','lucide','ngraph.graph','ngraph.path','ngraph.events','cannon-es'].map(name=>readFileSync(new URL(`./node_modules/${name}/LICENSE`,import.meta.url),'utf8')).join('\n')
export default defineConfig({plugins:[viteSingleFile(),{
  name:'licenses',apply:'build',
  transformIndexHtml(html){return html.replace('</body>',`<!--\n${notices}\n-->\n</body>`)},
  closeBundle(){
    const html=readFileSync('dist/index.html','utf8').replace(/\r+\n/g,'\n')
    if(Buffer.byteLength(html)>50000000)throw Error('Single-file release exceeds 50 MB')
    writeFileSync('dist/index.html',html)
    writeFileSync('Shunde-Explorer.html',html)
  }
}]})
