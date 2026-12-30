import {inspect} from './inspect.mjs'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {validGroup} from './validate.mjs'
const sql=new DatabaseSync(new URL('./japon.sqlite',import.meta.url))
const page=readFileSync(new URL('../index.html',import.meta.url))
const servedPage=page.toString().replace('const hosted=false,','const hosted=true,')
const staticAssets={
  '/manifest.webmanifest':['../manifest.webmanifest','application/manifest+json; charset=utf-8'],
  '/sw.js':['../sw.js','application/javascript; charset=utf-8'],
  '/icon.svg':['../icon.svg','image/svg+xml'],
  '/icon-192.png':['../icon-192.png','image/png'],
  '/icon-512.png':['../icon-512.png','image/png'],
  '/apple-touch-icon.png':['../apple-touch-icon.png','image/png']
}
sql.exec('CREATE TABLE IF NOT EXISTS plans (rev INTEGER PRIMARY KEY,payload TEXT NOT NULL)')
const read=sql.prepare('SELECT payload FROM plans ORDER BY rev DESC LIMIT 1')
const save=sql.prepare('INSERT OR IGNORE INTO plans(rev,payload) SELECT ?,? WHERE COALESCE((SELECT MAX(rev) FROM plans),0)=?')
createServer(async(req,res)=>{
const send=(code,x='{}',mime='application/json')=>{res.writeHead(code,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(x)}
try{
let url=req.url.split('?')[0];if(url==='/'||url==='/index.html')return send(200,servedPage,'text/html')
if(staticAssets[url]){const[rel,ct]=staticAssets[url];res.writeHead(200,{'Content-Type':ct,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});return res.end(readFileSync(new URL(rel,import.meta.url)))}
if(url==='/api/info')return await inspect(req,send);if(url!='/api/trip')return send(404)
if(req.method==='GET')return send(200,read.get()?.payload||'{"rev":0}')
if(req.method!=='POST'||req.headers['x-trip']!=='save'||req.headers['sec-fetch-site']==='cross-site')return send(403)
let bytes=0,body=[]
for await(const chunk of req){bytes+=chunk.length;if(bytes>2000000)return send(413);body.push(chunk)}
let doc=JSON.parse(Buffer.concat(body).toString())
if(!validGroup(doc))return send(400)
send(save.run(doc.rev,JSON.stringify(doc),doc.rev-1).changes?200:409)
}catch{send(500)}
}).listen(8791,'127.0.0.1',()=>console.log('http://127.0.0.1:8791'))
