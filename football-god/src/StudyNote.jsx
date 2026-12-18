import React from 'react'
import './StudyNote.css'

// Keep a row visible as plain text when a line search drops its header.
function cells(line){
 if(!line?.includes('|'))return []
 return line.trim().replace(/^\||(?<!\\)\|$/g,'').split(/(?<!\\)\|/)
  .map(cell=>cell.trim().replace(/\\\|/g,'|'))
}

export default function StudyNote({lines,inline=text=>text}){
 const content=text=>text.split(/\*\*([^*]+)\*\*/g).map((part,i)=>i%2
  ?<strong key={i}>{inline(part)}</strong>
  :<React.Fragment key={i}>{part&&inline(part)}</React.Fragment>)
 const blocks=[]
 for(let i=0;i<lines.length;i++){
  const line=lines[i]
  if(!line.trim())continue
  const heading=line.match(/^(#{1,6})\s+(.+)/)
  if(heading){
   const Heading='h'+Math.min(6,heading[1].length+2)
   blocks.push(<Heading key={i}>{content(heading[2])}</Heading>)
   continue
  }
  const head=cells(line)
  const rule=head.length?cells(lines[i+1]):[]
  if(!rule.length||rule.length!==head.length||!rule.every(cell=>/^:?-{3,}:?$/.test(cell))){
   blocks.push(<p key={i}>{content(line)}</p>)
   continue
  }
  const start=i,rows=[]
  const align=rule.map(cell=>cell.endsWith(':')?cell.startsWith(':')?'center':'right':'left')
  i++
  while(i+1<lines.length){
   const row=cells(lines[i+1])
   if(row.length!==head.length)break
   rows.push(row)
   i++
  }
  blocks.push(<div key={start} className="noteTable" role="region" aria-label={head.join(', ')} tabIndex={0}>
   <table>
    <thead><tr>{head.map((cell,j)=><th key={j} scope="col" style={{textAlign:align[j]}}>{content(cell)}</th>)}</tr></thead>
    <tbody>{rows.map((row,k)=><tr key={k}>
     {row.map((cell,j)=><td key={j} style={{textAlign:align[j]}}>{content(cell)}</td>)}
    </tr>)}</tbody>
   </table>
  </div>)
 }
 return <article className="doc studyNote">{blocks}</article>
}
