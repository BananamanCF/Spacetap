import {createServer} from 'node:http'
import {readFileSync,writeFileSync,renameSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {pathToFileURL} from 'node:url'
const root=new URL('./public/',import.meta.url)
const read=file=>readFileSync(new URL(file,root),'utf8')
const rules=runInNewContext(['objects.js','catalog.js','daily.js'].map(read).join('\n')+'\n;({validate,validDay})')
const files=new Map([['/','../manager.html'],['/planet.svg','planet.svg'],['/objects.js','objects.js'],['/daily.js','daily.js'],['/catalog.js','catalog.js'],['/schedule.js','schedule.js'],['/fonts/space-grotesk-latin-400-normal.woff2','fonts/space-grotesk-latin-400-normal.woff2']])
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',svg:'image/svg+xml',woff2:'font/woff2'}
export function updateSchedule(file,{day,rows,previous}){
  if(typeof day!=='string'||!rules.validDay(day))throw Error('Invalid date.')
  const data=JSON.parse(readFileSync(file,'utf8').replace(/^\s*const schedule\s*=\s*/,'').trim())
  if(JSON.stringify(data[day]??null)!==JSON.stringify(previous))throw Error('This date changed. Reload the editor before saving.')
  if(rows===null)delete data[day]
  else data[day]=rules.validate(rows)
  const sorted=Object.fromEntries(Object.keys(data).sort().map(k=>[k,data[k]]))
  const tmp=new URL('schedule.tmp',file)
  writeFileSync(tmp,'const schedule = '+JSON.stringify(sorted,null,2)+'\n')
  renameSync(tmp,file)
}
export function editor(file=new URL('schedule.js',root)){
  return createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Frame-Options','DENY')
    const host='127.0.0.1:'+req.socket.localPort
    if(req.headers.host!==host){res.writeHead(403);return res.end()}
    try{
      if(req.method==='GET'&&files.has(req.url)){
        const name=files.get(req.url)
        res.setHeader('Content-Type',mime[name.split('.').pop()])
        return res.end(readFileSync(name==='schedule.js'?file:new URL(name,root)))
      }
      if(req.method==='POST'&&req.url==='/save'&&req.headers.origin==='http://'+host&&req.headers['content-type']==='application/json'){
        let source=''
        req.setEncoding('utf8')
        for await(const chunk of req){source+=chunk;if(source.length>4096)throw Error('Too much data.')}
        updateSchedule(file,JSON.parse(source))
        return res.end('Saved')
      }
      res.writeHead(404);res.end()
    }catch(e){res.writeHead(400);res.end(e.message)}
  })
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  editor().listen(5174,'127.0.0.1',()=>console.log('Challenge editor running at http://127.0.0.1:5174/'))
}
