import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { readFileSync,writeFileSync } from 'node:fs'

const notices = ['three','lucide','ngraph.graph','ngraph.path','ngraph.events'].map(name=>readFileSync(new URL(`./node_modules/${name}/LICENSE`,import.meta.url),'utf8')).join('\n')
export default defineConfig({plugins:[viteSingleFile(),{
  name:'licenses',apply:'build',
  transformIndexHtml(html){return html.replace('</body>',`<!--\n${notices}\n-->\n</body>`)},
  closeBundle(){
    const html=readFileSync('dist/index.html','utf8').replace(/\r+\n/g,'\n')
    writeFileSync('dist/index.html',html)
    writeFileSync('Shunde-Explorer.html',html)
    for(const [file,key] of [['Chunfeng','chunfeng'],['NorthGate','north'],['Lingyun','lingyun'],['Plan','plan'],['Library','library'],['Study','study'],['Administration','flag'],['Courtyard','courtyard'],
      ['Store','seven'],['Chunlin','chunlin'],['WishTree','wish'],['Arena','court'],['Rehab','rehab'],['BME','bme'],['Room303','room303'],['Pods','pods'],['Athletics','track'],
      ['Chunhua','chunhua'],['Qiushi','qiushi'],['Lecture','lecture'],['Computer','computer'],['Anatomy','anatomy'],['Dance','dance'],['Stands','stands'],['Walkway','walkway'],['Lab','lab']]){
      writeFileSync(`dist/${file}.html`,html.replace('<html lang=',`<html data-start="${key}" lang=`))
    }
  }
}]})
