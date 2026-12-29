'use strict'
const el=k=>document.getElementById(k),names=['Bomba principal','Reserva 1','Reserva 2','Irrigação','Iluminação','Alarme']
let cfg,busy=false
el('matrix').innerHTML=names.map((name,i)=>'<div class="matrix"><span>Q'+(i+1)+' · '+name+'</span>'+([1,2,4].includes(i)?['manual','schedules'].map((k,n)=>'<input type="checkbox" data-k="'+k+'" value="'+(1<<i)+'" aria-label="'+(n?'Agenda':'Manual')+' Q'+(i+1)+'">').join(''):'<span class="readonly">Só leitura</span>')+'</div>').join('')
const choices=()=>[...document.querySelectorAll('[data-k]')]
function say(msg,bad=false){el('state').textContent=msg;el('state').classList.toggle('bad',bad)}
function hide(){el('once').hidden=true;el('secret').value=''}
function locks(){for(const x of choices())x.disabled=!el('enable').checked}
function draw(s){
 cfg=s;el('device').textContent=s.id;el('address').textContent=location.origin+'/api/v1/'
 el('status').textContent=!s.enabled?'Desativado':s.manual||s.schedules?'Leitura e comandos':'Somente leitura'
 el('status').className=s.enabled?'enabled':''
 for(const k of ['name','project','location'])el(k).value=s[k]
 el('enable').checked=s.enabled;el('enable').disabled=!s.hasKey
 el('dns').textContent='Nome na rede · '+s.host
 el('revoke').disabled=!s.hasKey
 el('rotate').textContent=s.hasKey?'Substituir chave':'Gerar chave'
 el('keyInfo').textContent=s.hasKey?'Chave cadastrada · HMAC-SHA256':'Gere uma chave para liberar o acesso.'
 el('last').textContent=s.lastAccessAgo==null?'Sem acesso autenticado nesta inicialização.':'Último acesso há '+s.lastAccessAgo+' s nesta consulta.'
 for(const x of choices())x.checked=!!(s[x.dataset.k]&Number(x.value))
 locks();hide()
 if(s.secret){el('secret').value=s.secret;delete s.secret;el('once').hidden=false}
}
async function request(op){
 if(busy)return
 const body=op?{op,boot:cfg.boot,configRev:cfg.configRev}:null
 if(op==='save'){
  for(const k of ['name','project','location'])body[k]=el(k).value.trim()
  body.enabled=el('enable').checked
  for(const k of ['manual','schedules'])body[k]=choices().filter(x=>x.dataset.k===k&&x.checked&&!x.disabled).reduce((a,x)=>a|Number(x.value),0)
  if(body.enabled&&(body.manual||body.schedules)&&!confirm('Permitir que a central comande as saídas selecionadas?'))return
 }
 if(op==='revoke'&&!confirm('Revogar a chave e desligar o acesso da central?'))return
 if(op==='rotate'&&cfg.hasKey&&!confirm('A chave atual deixará de funcionar e a API será desativada. Continuar?'))return
 const draft=op==='rotate'?['name','project','location'].map(k=>el(k).value):null
 busy=true;el('edit').disabled=true;say('Consultando placa…')
 try{
  const r=await fetch('/admin/integration',{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(5500)})
  if([401,403].includes(r.status))return location.replace('/')
  if(!r.ok)throw Error(await r.text())
  draw(await r.json())
  if(draft)['name','project','location'].forEach((k,i)=>el(k).value=draft[i])
  say(op==='rotate'?'Chave criada. Guarde a chave antes de ativar e salvar.':op==='revoke'?'Chave revogada.':op?'Configuração salva.':'')
  if(op==='rotate')el('secret').focus()
 }catch(e){say(e.name==='Error'?e.message:'Sem confirmação. Reabra a página para conferir.',true)}
 finally{busy=false;el('edit').disabled=!cfg}
}
el('form').onsubmit=e=>{e.preventDefault();request('save')}
el('enable').onchange=locks
el('rotate').onclick=()=>request('rotate')
el('revoke').onclick=()=>request('revoke')
el('hide').onclick=hide
window.addEventListener('pagehide',hide)
request()
