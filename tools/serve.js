import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
const root = new URL('../',import.meta.url)
const mime = {'.html':'text/html','.css':'text/css','.js':'text/javascript','.ts':'text/plain','.md':'text/plain','.svg':'image/svg+xml'}
const server = createServer(async (req,res)=>{
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname==='/' ? 'index.html' : url.pathname.slice(1)
  const type = mime[extname(path)]
  if (type && /^(index\.html|[\w-]+\.(svg|css|js|md)|(?:vendor|src|web)\/[\w./-]+)$/.test(path)) {
    try {
      const data = await readFile(new URL(path,root))
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'})
      return res.end(data)
    } catch {}
  }
  res.writeHead(404)
  res.end('Not found')
})
server.listen(Number(process.env.PORT || 4147),'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port))
