const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const root=path.resolve(process.argv[2]||path.join(__dirname,'../..'))
const assets={0:'index.html',2:'web/lsa.png',3:'web/login.js',8:'bancada.html',9:'bancada.js',10:'reles.html',11:'reles.js',12:'reles.css',13:'menu.js',14:'painel.css',15:'integracoes.html',16:'integracoes.js'}
let out='#pragma once\n'
for(const [i,file] of Object.entries(assets)){
 let data=fs.readFileSync(path.join(i>=8?__dirname:root,file))
 if(file.endsWith('.js'))new Function(data.toString())
 if(i==8||i==10||i==15)data=Buffer.from(data.toString().replace('</body>','<script defer src="/web/menu.js"></script></body>'))
 // Aproveita o fluxo DEFLATE otimizado apenas quando descompacta exatamente aos mesmos bytes.
 if(i==2 && data.toString('ascii',37,41)==='IDAT' && data.readUInt32BE(33)===data.length-57){
  const stream=fs.readFileSync(path.join(__dirname,'lsa.deflate'))
  if(!zlib.inflateSync(data.subarray(41,-16)).equals(zlib.inflateSync(stream)))throw Error('Atualize lsa.deflate com compactar.py')
  const size=Buffer.alloc(4),crc=Buffer.alloc(4)
  size.writeUInt32BE(stream.length)
  crc.writeUInt32BE(zlib.crc32(stream,zlib.crc32(Buffer.from('IDAT'))))
  data=Buffer.concat([data.subarray(0,33),size,Buffer.from('IDAT'),stream,crc,data.subarray(-12)])
 }
 const bytes=zlib.gzipSync(data,{level:9})
 out+='static const uint8_t asset'+i+'[] PROGMEM={\n'+bytes.toString('hex').match(/.{1,64}/g).map(line=>line.match(/../g).map(b=>'0x'+b).join(',')).join(',\n')+'};\n'
}
fs.writeFileSync(path.join(__dirname,'assets.h'),out)
