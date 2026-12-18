import assert from 'node:assert/strict'
import {createElement as h} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'

const server=await createServer({root:import.meta.dirname,configFile:false,
 server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
try{
 const {default:StudyNote}=await server.ssrLoadModule('/src/StudyNote.jsx')
 const render=lines=>renderToStaticMarkup(h(StudyNote,{lines,inline:text=>h('span',{},text)}))
 const pair=['| Left | Right |','| --- | ---: |','| **A** | 1 |','| B | 2 |']
 const html=render(['# Notes','## Review',...pair,'<script>blocked</script>'])
 assert.match(html,/<h4><span>Review/)
 assert.match(html,/<strong><span>A/)
 assert.match(html,/<td style="text-align:right"><span>2/)
 assert.match(html,/&lt;script&gt;/)
 assert.doesNotMatch(html,/<script>/)
 assert.equal(html.split('<tr>').length-1,3)
 // Search can return an isolated body row. Keep its text visible.
 const partial=render(pair.slice(-1))
 assert.doesNotMatch(partial,/<table>/)
 assert.match(partial,/B \| 2/)
 assert.match(render(['A | B','---|---','wide\\|side | short']),/wide\|side/)
 console.log('Study note formatting, line-search fallback and escaped text verified')
}finally{await server.close()}
