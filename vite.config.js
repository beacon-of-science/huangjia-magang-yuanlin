import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import {assertOutputDirectory,compressModels,licenseNotices,validateOfflineHtml} from './tools/build/offline-game.mjs'

export default defineConfig({
  build:{outDir:'dist',copyPublicDir:false},
  plugins:[viteSingleFile(),{
    name:'offline-game',apply:'build',enforce:'post',
    configResolved(){assertOutputDirectory('dist')},
    transformIndexHtml(html){return html.replace('</body>',()=>`<!--\n${licenseNotices()}\n-->\n</body>`)},
    // Run after viteSingleFile has inlined the JS and CSS, before writing files.
    generateBundle:{order:'post',handler(_,bundle){
      const page=bundle['index.html']
      if(page?.type!=='asset'||Object.keys(bundle).length!==1){
        throw Error(`Expected only index.html, got ${Object.keys(bundle).join(', ')}`)
      }
      page.source=compressModels(page.source)
      validateOfflineHtml(Buffer.from(page.source))
    }}
  }]
})
