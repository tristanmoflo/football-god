import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {viteSingleFile} from 'vite-plugin-singlefile'
import fs from 'node:fs'
import path from 'node:path'
const dir=path.resolve(import.meta.dirname,'../SF-Codex')
export default defineConfig({
  plugins:[{
    name:'local-study-snapshot',
    resolveId(id){if(id==='virtual:study')return '\0'+id},
    load(id){
      if(id!=='\0virtual:study') return
      if (process.env.LOCAL_STUDY!=='1'||process.env.VERCEL) return "export const zip=''; export const extras={}"
      const read=(name,encoding='utf-8')=>{
        const filename=path.join(dir,name)
        this.addWatchFile(filename)
        return fs.readFileSync(filename,encoding)
      }
      const extras=['SF-Gameplan.md','START-HERE.md',...fs.readdirSync(path.join(dir,'research')).filter(f=>!f.startsWith('.')).map(f=>'research/'+f)]
      return 'export const zip='+JSON.stringify(read('SF-Charting.zip','base64'))+';export const extras='+JSON.stringify(Object.fromEntries(extras.map(f=>[f,read(f)])))
    }
  },react(),viteSingleFile()],
  build:{target:'es2022',reportCompressedSize:false},
  server:{host:'127.0.0.1'}
})
