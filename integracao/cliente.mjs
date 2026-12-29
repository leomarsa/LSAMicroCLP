import {createHmac} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const resources=new Set(['device','status','health','inputs','sensors','relays','schedules','events'])
const keyPattern=/^[a-f0-9]{64}$/
const idPattern=/^lsa-[a-f0-9]{12}$/

export class MicroCLP {
  #base
  #key
  #id
  constructor({url,id,secret}) {
    const target=new URL(url)
    if(!['http:','https:'].includes(target.protocol)||target.username||target.password||target.search||target.hash||target.pathname!=='/')
      throw new Error('Forneça a origem da placa, sem caminho, parâmetros ou credenciais.')
    if(!idPattern.test(id)||!keyPattern.test(secret)) throw new Error('ID ou chave ausente ou inválida.')
    this.#base=target.origin
    this.#key=Buffer.from(secret,'hex')
    this.#id=id
  }
  async #fetch(path,options={}) {
    const r=await fetch(this.#base+path,{...options,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)})
    let result
    try {result=await r.json()} catch {throw new Error('Resposta sem JSON. HTTP '+r.status)}
    if(!r.ok)throw Object.assign(new Error(result.error||('HTTP '+r.status)),{status:r.status})
    if(result.id!==this.#id) throw new Error('A identidade recebida não corresponde à placa cadastrada.')
    return result
  }
  async #request(method,path,payload) {
    const ch=await this.#fetch('/api/v1/challenge')
    const hex=/^[0-9a-f]{32}$/
    if(!hex.test(ch.boot)||!hex.test(ch.nonce))throw new Error('Desafio inválido.')
    if(payload&&payload.boot!==ch.boot)throw new Error('A placa reiniciou. Consulte o estado de novo.')
    const body=payload?JSON.stringify(payload):''
    const canonical=[this.#id,ch.boot,ch.nonce,method,path,body].join('\n')
    const sig=createHmac('sha256',this.#key).update(canonical,'utf8').digest('hex')
    const headers={'X-LSA-Nonce':ch.nonce,'X-LSA-Signature':sig}
    if(payload)headers['Content-Type']='application/json'
    const result=await this.#fetch(path,{method,headers,body:body||undefined})
    if(result.boot!==ch.boot)throw new Error('Inicialização divergente. Confira o estado.')
    return result
  }
  read(resource='status'){
    if(!resources.has(resource))throw new Error('Recurso desconhecido.')
    return this.#request('GET','/api/v1/'+resource)
  }
  #write(resource,q,snapshot,command) {
    if(![2,3,5].includes(q))throw new Error('Canal protegido ou inválido.')
    if(snapshot?.id!==this.#id||!Number.isSafeInteger(snapshot.rev)||!snapshot.boot)
      throw new Error('Consulte o estado desta placa antes do comando.')
    const {id,boot,rev}=snapshot
    return this.#request('PUT','/api/v1/'+resource+'/'+q,{id,boot,rev,...command})
  }
  setRelay(q,on,snapshot) {
    if(typeof on!=='boolean')throw new Error('Use true ou false.')
    return this.#write('relays',q,snapshot,{on})
  }
  setSchedule(q,plan,snapshot){
    if(typeof plan?.enabled!=='boolean')throw new Error('Informe enabled.')
    if(!plan.enabled)return this.#write('schedules',q,snapshot,{enabled:false})
    const {start,end,days,resume}=plan
    if(![start,end].every(x=>Number.isInteger(x)&&x>=0&&x<1440)||start===end||
       !Number.isInteger(days)||days<1||days>127||typeof resume!=='boolean')throw new Error('Agenda inválida.')
    return this.#write('schedules',q,snapshot,{enabled:true,start,end,days,resume})
  }
}

// Execução direta limitada a consultas. Importar o módulo não inicia requisições.
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try {
    const {LSA_URL:url,LSA_ID:id,LSA_SECRET:secret}=process.env
    const board=new MicroCLP({url,id,secret})
    console.log(JSON.stringify(await board.read(process.argv[2]||'status'),null,2))
  } catch(err) {
    console.error('Falha na consulta:',err.status||'',err.message)
    process.exitCode=1
  }
}
