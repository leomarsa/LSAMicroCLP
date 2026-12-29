import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes,createHmac} from 'node:crypto'
import {MicroCLP} from './cliente.mjs'

test('Contrato HTTP sem conexão com hardware',async t=>{
 const secret=randomBytes(32),id='lsa-'+randomBytes(6).toString('hex'),url='http://placa.invalid'
 const board=new MicroCLP({url,id,secret:secret.toString('hex')})
 let boot=randomBytes(16).toString('hex'),nonce,rev=12,requests=0,observed,deny=false,other=false
 t.mock.method(globalThis,'fetch',async (ref,options)=>{
  const p=new URL(ref).pathname
  assert.equal(new URL(ref).origin,url)
  assert.equal(options.redirect,'error')
  if(p==='/api/v1/challenge'){
   nonce=randomBytes(16).toString('hex')
   return Response.json({id:other?'lsa-000000000001':id,boot,nonce,ttl:10})
  }
  requests++
  const {method,body='',headers}=options
  const expect=createHmac('sha256',secret).update(id+'\n'+boot+'\n'+nonce+'\n'+method+'\n'+p+'\n'+body).digest('hex')
  assert.equal(headers['X-LSA-Signature'],expect)
  assert.equal(headers['X-LSA-Nonce'],nonce)
  nonce=null
  if(deny)return Response.json({error:'channel_denied'},{status:403})
  if(method==='PUT'){
   observed={p,...JSON.parse(body)}
   assert.equal(observed.id,id)
   assert.equal(observed.boot,boot)
   assert.equal(observed.rev,rev++)
  }else assert.equal(method,'GET')
  return Response.json({id,boot,rev})
 })
 for(const kind of ['device','health','inputs','sensors','relays','schedules','events'])await board.read(kind)
 let s=await board.read()
 s=await board.setRelay(2,true,s)
 assert.equal(observed.p,'/api/v1/relays/2')
 assert.equal(observed.on,true)
 s=await board.setRelay(2,false,s)
 assert.equal(observed.on,false)
 s=await board.setSchedule(5,{enabled:true,start:1080,end:1380,days:127,resume:true},s)
 assert.equal(observed.p,'/api/v1/schedules/5')
 assert.equal(observed.days,127)
 s=await board.setSchedule(5,{enabled:false},s)
 assert.equal(observed.enabled,false)
 const n=requests
 for(const q of [1,4,6,7])assert.throws(()=>board.setRelay(q,true,s))
 assert.throws(()=>board.setSchedule(3,{enabled:true,start:1,end:1,days:1,resume:true},s))
 assert.throws(()=>board.read('unknown'))
 assert.throws(()=>board.setRelay(2,true,{...s,id:'other'}))
 other=true
 await assert.rejects(board.read(),/identidade/)
 other=false;boot=randomBytes(16).toString('hex')
 await assert.rejects(board.setRelay(2,true,s),/reiniciou/)
 assert.equal(requests,n)
 s=await board.read()
 deny=true
 await assert.rejects(board.setRelay(2,true,s),e=>e.status===403)
 assert.equal(requests,n+2)
})
