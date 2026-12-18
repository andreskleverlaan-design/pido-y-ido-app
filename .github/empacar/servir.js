const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib');
const root=process.argv[2],port=+process.argv[3]||8099;
const T={'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.webmanifest':'application/json'};
http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(root,p);
fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end();}const t=T[path.extname(f)]||'application/octet-stream';
if(/javascript|css|html|svg|json/.test(t)){b=zlib.gzipSync(b,{level:6});r.writeHead(200,{'Content-Type':t,'Content-Encoding':'gzip','Cache-Control':'no-store'});}else r.writeHead(200,{'Content-Type':t});r.end(b);});}).listen(port);
