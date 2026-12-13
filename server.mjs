import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'

const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain'}
const port=Number(process.env.PORT||5173)
createServer(async(req,res)=>{
  try {
    let path=new URL(req.url,'http://localhost').pathname
    if(path==='/')path='/index.html'
    if(!/^\/(fonts\/)?[\w.-]+$/.test(path)||!types[extname(path)])throw Error()
    const file=await readFile(new URL('./public'+path,import.meta.url))
    res.writeHead(200,{'Content-Type':types[extname(path)],'Cache-Control':'no-cache'})
    res.end(file)
  } catch {res.writeHead(404);res.end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('Spacetap running at http://127.0.0.1:'+port))
