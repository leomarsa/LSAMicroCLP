'use strict'
const el=id=>document.getElementById(id)
const names=['Bomba principal','Reserva 1','Reserva 2','Irrigação','Iluminação','Alarme']
const symbols=[
'M3 17h18M4 17V8h13v9M17 10h4v5h-4M8 8V4h5v4M8 12h5M6 20h10',
'M3 16h4m10 0h4M7 16l10-8M7 16a1 1 0 1 0 0 .1M17 16a1 1 0 1 0 0 .1',
'M3 16h4m10 0h4M7 16l10-8M7 16a1 1 0 1 0 0 .1M17 16a1 1 0 1 0 0 .1',
'M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0c0-5-5-9-7-13M9 15q0 3 3 3',
'M9 18h6M10 21h4M9 15c0-3-4-3-4-8a7 7 0 0 1 14 0c0 5-4 5-4 8z',
'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5zM10 20q2 3 4 0M12 2v1M3 4l-2 3M21 4l2 3']
const days=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb']
const hhmm=m=>[Math.floor(m/60),m%60].map(v=>String(v).padStart(2,'0')).join(':')
const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
let state=null,busy=false,reading=false,seq=0,editing=0,editRev=0,lastTouch=0,healthy=false
el('days').innerHTML=days.map((d,i)=>'<label>'+d+'<input type="checkbox" value="'+(1<<i)+'"></label>').join('')
el('grid').innerHTML=names.map((n,i)=>`<article id="c${i}"><div class="line"><span class="code">Q${i+1} &nbsp; / &nbsp; REL${i+1}</span><span class="badge">Aguardando</span></div><div class="identity"><div class="symbol"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${symbols[i]}"/></svg></div><div><h3>${n}</h3><div class="mode">—</div></div></div><div class="actions"><button disabled class="primary" data-cmd="on" aria-label="Ligar Q${i+1} ${n}">Ligar</button><button disabled class="danger" data-cmd="off" aria-label="Desligar Q${i+1} ${n}">Desligar</button></div><div class="line schedule"><span>—</span><button data-cmd="timer" disabled>Programar</button></div><div class="line policy"><span></span><button data-cmd="config" hidden>Configurar</button></div></article>`).join('')
const page=location.pathname==='/index.html'?'/':location.pathname
const home=page==='/'
const titles={'/':'Visão geral','/reles':'Controle de relés','/agendas':'Agendas','/automacoes':'Automações','/sensores':'Sensores','/sistema':'Sistema','/historico':'Eventos','/reservatorio':'Reservatório','/usuarios':'Usuários'}
const controls=['/reles','/agendas','/automacoes'].includes(page)
document.title=titles[page]+' | LSA Micro CLP'
document.querySelector('h1').textContent=titles[page]
document.body.classList.add(home?'home':page.slice(1))
el('grid').hidden=!controls
el('panel').hidden=controls
el('stop').hidden=page!=='/reles'
document.querySelector('.info').hidden=!controls
if(home||page==='/sistema'){
 el('panel').insertAdjacentHTML('beforebegin','<section id="metrics"></section>')
}
if(home)el('stop').insertAdjacentHTML('afterend','<a class="primary" href="/reles">Controlar relés →</a>')
else el('stop').insertAdjacentHTML('beforebegin','<a class="back" href="/">← Visão geral</a>')
if(page==='/reles'){
 el('grid').insertAdjacentHTML('beforebegin','<div class="line hint"><span>Comando manual e estado das seis saídas</span><span><a class="back" href="/agendas">Agendas →</a><a class="back" href="/automacoes">Automações →</a></span></div>')
}
if(page==='/agendas'||page==='/automacoes'){
 el('grid').insertAdjacentHTML('beforebegin','<div class="hint">'+(page==='/agendas'?'Escolha uma saída para programar o horário e os dias. A ativação dentro do período liga a saída imediatamente.':'Escolha Configurar em uma saída desligada para seguir D1, D2 ou D4. Para interromper a regra, use Desligar e pausar.')+'</div>')
}
function upcoming(s){
 if(!s.ready)return ['—','Verifique o relógio']
 let best=Infinity,desc=''
 const now=s.wall/60,mid=Math.floor(now/1440)*1440
 s.channels.forEach((c,i)=>{
  if(!c.timer)return
  for(let d=-1;d<=7;d++){
   const day=mid+d*1440
   if(!(c.days&(1<<((day/1440+4)%7))))continue
   for(const [t,label] of [[day+c.start,'Ligar'],[day+c.end+(c.end<c.start?1440:0),'Desligar']]){
    if(t>now&&t<best){best=t;desc=label+' Q'+(i+1)+' · '+names[i]}
   }
  }
 })
 if(!desc)return ['—','Nenhuma agenda ativa']
 const n=Math.floor((best-mid)/1440)
 return [hhmm(best%1440)+' · '+(n===0?'Hoje':n===1?'Amanhã':days[(mid/1440+n+4)%7]),desc]
}
function overview(valid){
 const s=state,up=s?.up||0
 const [time,detail]=valid?upcoming(s):['—','Sem leitura']
 const item=(k,v,d,path)=>'<article><div class="line"><span>'+k+'</span><svg viewBox="0 0 24 24"><path d="'+path+'"/></svg></div><strong>'+v+'</strong><small>'+d+'</small></article>'
 const contents=item('Próxima ação',time,detail,'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2')+
 item('Tempo ligado',healthy?Math.floor(up/86400)+'d '+hhmm(Math.floor(up/60)%1440):'—','Desde a partida','M2 12h5l3-8 4 16 3-8h5')+
 item('Memória livre',healthy?Math.round(s.free/1024)+' KiB':'—',healthy?'Heap de '+Math.round(s.total/1024)+' KiB':'Sem leitura','M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3')+
 item('Temperatura',healthy&&Number.isFinite(s.temp)?s.temp.toFixed(1).replace('.',',')+' °C':'—','Interna do ESP32','M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0M12 10v8')
 if(el('metrics').dataset.last!==contents){el('metrics').innerHTML=contents;el('metrics').dataset.last=contents}
}

function notice(t,error=false){el('notice').textContent=t;el('notice').className=error?'bad':''}
let sampled=0
function clock(){
 const elapsed=performance.now()-sampled
 const valid=healthy&&state?.ready&&state?.wall&&elapsed<6500
 const now=new Date(valid?state.wall*1000+elapsed:0)
 el('clock').textContent=valid?now.toISOString().slice(11,19):'--:--:--'
 el('date').textContent=valid?now.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'}):(healthy&&elapsed<8500?'Conferir relógio':'Sem leitura')
}
setInterval(clock,500)
el('sync').onclick=()=>{
 if(!confirm('Ajustar o DS3231 para a data e hora deste dispositivo? '+new Date().toLocaleString('pt-BR')))return
 const now=new Date()
 send('clock',0,{time:Math.floor(now.getTime()/1000)-now.getTimezoneOffset()*60})
}
function paint(){
 const valid=healthy&&state?.ok&&state.storage,readOnly=!state||state.role==='monitor'
 el('role').textContent=state?.role||''
 el('net').textContent=valid?'Expansor conectado':healthy?(state?.storage===false?'Falha na memória':'Falha no expansor'):'Sem comunicação'
 el('net').className=valid?'good':''
 el('count').textContent=valid?state.channels.filter(c=>c.on).length+' de 6 ligadas':'Estado desconhecido'
 if(!healthy)el('updated').textContent='Sem leitura atual'
 el('signal').textContent=healthy?'Wi-Fi '+state.rssi+' dBm':''
 el('stop').disabled=busy||readOnly
 el('sync').hidden=state?.role!=='admin'||!['/agendas','/sistema','/reles'].includes(page)
 el('sync').disabled=busy||!valid
 clock()
 if(home||page==='/sistema')overview(valid)
 if(!controls){renderPanel(valid);return}
 for(let i=0;i<6;i++){
  const a=el('c'+i),c=state?.channels[i],btn=k=>a.querySelector('[data-cmd="'+k+'"]')
  a.hidden=page==='/automacoes'&&!!c&&!c.allowed
  if(page!=='/reles')btn('off').hidden=page==='/agendas'?!c?.timer:!c?.input
  a.classList.toggle('live',!!(valid&&c.on))
  a.querySelector('.badge').textContent=!valid?'Sem leitura':c.on?'Ligado':'Desligado'
  const duration=c?.minutes?c.minutes+' min':'Sem limite'
  const left=Math.max(0,c?.left||0)
  a.querySelector('.mode').textContent=!valid?'—':c.input?'Automação · D'+c.input:c.timer?(!state.ready?'Aguardando relógio':c.resume?'Agenda · retomada automática':'Agenda · pausa ao reiniciar'):c.pending?'Aguardando relógio':c.on?(c.minutes?'Manual · '+(left>=3600?Math.floor(left/3600)+'h ':'')+hhmm(left%3600)+' restantes':'Manual · sem limite'):c.saved?'Agenda pausada':'Manual'
  a.querySelector('.policy span').textContent=!valid?'—':c.input?'Segue o nível alto de D'+c.input:c.timer?'Controle por horário':(c.restore?'Retoma':'Inicia desligado')+' · '+duration
  btn('config').hidden=page==='/agendas'||state?.role!=='admin'||!!c?.timer||!!c?.input||!!c?.on||!!c?.pending
  btn('config').disabled=busy||!valid
  a.querySelector('.schedule span').textContent=!valid?'—':c.saved?hhmm(c.start)+' – '+hhmm(c.end)+' · '+(c.days===127?'Diário':days.filter((_,j)=>c.days&(1<<j)).join(' ')):'Sem agenda'
  btn('on').disabled=busy||readOnly||!valid||c.on||c.timer||c.input||c.pending
  btn('off').disabled=busy||readOnly||!valid||(!c.on&&!c.timer&&!c.pending&&!c.input)
  btn('off').textContent=(c?.timer||c?.input)?'Desligar e pausar':'Desligar'
  btn('timer').hidden=page==='/automacoes'||state?.role!=='admin'||!!c?.input||!!c?.pending
  btn('timer').disabled=busy||!valid||!state.ready
  btn('timer').textContent=c?.timer?'Editar':c?.saved?'Reativar…':'Programar'

 }
}
async function request(body){
 const id=++seq
 try{
  const res=await fetch('/api/reles',{method:body?'POST':'GET',cache:'no-store',body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(5500)})
  if(id!==seq)return
  if(res.status===401){location.replace('/');return}
  if(!res.ok)throw Error((await res.text())||'Comando recusado.')
  const data=await res.json()
  if(id!==seq)return
  if(!healthy||body||data.rev!==state?.rev||data.ready!==state?.ready||data.storage!==state?.storage)notice(!data.storage?'Memória indisponível. Verifique as saídas.':!data.ready?'Verificando relógio. Com relógio inválido, pause as agendas antes de sincronizar.':data.last.includes('verificando relógio')?'Relógio da placa verificado.':data.last,!data.ok||!data.storage||!data.ready)
  if(!Array.isArray(data.adc)||!Array.isArray(data.cal)||!Array.isArray(data.di)||!Array.isArray(data.channels)||data.channels.length!==6||!data.channels.every(c=>typeof c.on==='boolean'))throw Error('Leitura incompleta.')
  state=data;sampled=performance.now();healthy=true;el('updated').textContent=data.ready?'Leitura às '+new Date(data.wall*1000).toISOString().slice(11,19):'Hora indisponível'
  if(body&&el('options').open)el('options').close()
  if(body&&el('editor').open)el('editor').close()
 }catch(e){
  if(id!==seq)return
  healthy=false
  const msg=e.name==='Error'?e.message:'Sem confirmação. Confira a placa antes de repetir.'
  notice(msg,true);el('error').textContent=msg;el('warn').textContent=msg
 }finally{paint()}
}
async function refresh(){if(reading||busy||document.hidden)return;reading=true;try{await request()}finally{reading=false}}
async function send(cmd,q,extra={}){
 if(busy)return
 busy=true;paint();notice('Conferindo saída no expansor…')
 try{await request({cmd,q,persist:true,policy:3,rev:state?.rev,...extra})}finally{busy=false;paint()}
}
el('grid').onclick=e=>{
 if(!controls)return
 const b=e.target.closest('button');if(!b||busy||b.disabled)return
 const i=Number(b.closest('article').id.slice(1)),c=state.channels[i]
 if(b.dataset.cmd==='config'){
  editing=i+1;editRev=state.rev
  el('which').textContent='Q'+editing+' · '+names[i]
  el('behavior').value=c.restore?'restore':'off'
  el('behavior').disabled=!c.allowed
  el('limit').max=c.allowed?1440:15
  el('limit').value=c.minutes||15
  el('unlimited').checked=c.minutes===0
  el('noLimit').hidden=!c.allowed
  el('warn').textContent=''
  updateOptions();el('options').showModal();return
 }
 if(b.dataset.cmd==='timer'){
  editing=i+1;editRev=state.rev
  el('erase').hidden=!c.saved||c.timer||c.on
  el('resume').disabled=!c.allowed
  el('resume').checked=c.saved?c.resume:i===4
  el('reason').textContent=c.allowed?'Sem esta opção, a agenda pausa ao reiniciar ou perder o Wi-Fi.':'Retomada bloqueada até a validação das proteções.'
  el('channel').textContent='Q'+editing+' · '+names[i]
  el('start').value=hhmm(c.start);el('end').value=hhmm(c.end)
  for(const x of el('days').querySelectorAll('input'))x.checked=!!(c.days&Number(x.value))
  el('error').textContent='';el('editor').showModal();return
 }
 if(b.dataset.cmd==='on'&&(c.restore||!c.minutes)&&!confirm('Ligar Q'+(i+1)+' '+(c.minutes?'por '+c.minutes+' min':'sem limite de tempo')+'? '+(c.restore?'Pode religar após reinício e operar sem Wi-Fi.':'Inicia desligado após reinício.')))return
 send(b.dataset.cmd,i+1)
}
el('plan').onsubmit=e=>{
 e.preventDefault()
 const start=mins(el('start').value),end=mins(el('end').value)
 let days=0
 for(const x of el('days').querySelectorAll('input:checked'))days|=Number(x.value)
 if(!days||start===end){el('error').textContent='Informe horários diferentes e ao menos um dia.';return}
 const now=new Date()
 send('timer',editing,{start,end,days,resume:el('resume').checked,time:Math.floor(now.getTime()/1000)-now.getTimezoneOffset()*60,rev:editRev})
}
el('erase').onclick=()=>{
 if(confirm('Excluir a agenda salva de Q'+editing+'?'))send('erase',editing,{rev:editRev})
}
el('cancel').onclick=()=>el('editor').close()
el('stop').onclick=()=>send('stop',0)
function updateOptions(){
 const v=el('behavior').value,auto=v.startsWith('D')
 el('timing').hidden=auto
 el('limit').disabled=auto||el('unlimited').checked
 el('help').textContent=el('behavior').disabled?'Canal protegido. Use de 1 a 15 minutos.':auto?'Segue a entrada mesmo sem rede e após reiniciar. Duas leituras altas ligam, uma baixa desliga. Confirme o sinal antes de ativar.':v==='restore'?'Retoma o último comando manual mesmo sem Wi-Fi. O tempo desligado conta no prazo.':'Desliga ao reiniciar ou perder o Wi-Fi. Para seguir a agenda, use Programar.'
 el('saveOptions').textContent=auto?'Ativar automação':'Salvar configuração'
}
el('behavior').onchange=el('unlimited').onchange=updateOptions
el('back').onclick=()=>el('options').close()
el('settings').onsubmit=e=>{
 e.preventDefault()
 const v=el('behavior').value,input=v.startsWith('D')?Number(v[1]):0,c=state.channels[editing-1]
 if(input&&!confirm('Ativar Q'+editing+' pela entrada '+v+'? A saída poderá ligar agora e após reiniciar.'))return
 send('config',editing,{rev:editRev,input,restore:input?c.restore:v==='restore',minutes:input?c.minutes:el('unlimited').checked?0:Number(el('limit').value)})
}

const tank=`<section class="card tank"><div class="row"><h2 class="key"><svg viewBox="0 0 24 24"><path d="M12 2Q4 12 4 15a8 8 0 0 0 16 0Q20 12 12 2ZM8 15q0 3 3 4"/></svg> <a href="/reservatorio">Caixa d’água ↗</a></h2><span class="capacity">Capacidade &nbsp; <b>20.000 L</b></span></div>
<div class="diagram"><svg class="drawing" viewBox="0 0 250 264" stroke-width="1.35">
<defs><linearGradient id="steel"><stop stop-color="#6bbbe3" stop-opacity=".3"/><stop offset=".35" stop-color="#acdfff" stop-opacity=".12"/><stop offset=".82" stop-color="#498fdc" stop-opacity=".04"/><stop offset="1" stop-color="#66cbf1" stop-opacity=".24"/></linearGradient>
<pattern id="hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(34)"><path d="M1 0v10" stroke="#92dafa" opacity=".14"/></pattern></defs>
<defs><clipPath id="waterclip"><path d="M30 57h170v155c0 32-170 32-170 0Z"/></clipPath></defs><g stroke="#8abde4"><ellipse cx="115" cy="224" rx="99" ry="22" fill="#0d2247" opacity=".55"/><path d="M29 55v158c0 33 172 33 172 0V55" fill="url(#steel)"/><path d="M29 55v158c0 33 172 33 172 0V55" fill="url(#hatch)"/><g id="water" visibility="hidden" clip-path="url(#waterclip)"><rect id="fill" x="30" y="240" width="170" height="195" fill="#23c5dc" opacity=".68" stroke="none"/><ellipse id="surface" cx="115" cy="240" rx="85" ry="15" fill="#6de5ef" stroke="#abffff"/></g><path d="M29 212c0-32 172-32 172 0" stroke-dasharray="3 6" opacity=".5"/>
<path d="M29 55Q40 24 115 23Q190 24 201 55" fill="#2a5179"/><ellipse cx="115" cy="55" rx="86" ry="21" fill="url(#steel)"/><path d="M86 28v-9h58v9c0 9-58 9-58 0" fill="#356287"/><ellipse cx="115" cy="19" rx="29" ry="6" fill="#467aa3"/>
<path d="M29 67c0 29 172 29 172 0M29 197c0 29 172 29 172 0M29 202c0 29 172 29 172 0" opacity=".7"/>
<path d="M46 88v111M52 91v108" stroke="#b9eafa" opacity=".5"/>
<path d="M201 183h19v-7h7v25h-7v-7h-19z" fill="#204064"/><path d="M220 183v11M29 89H12V53H2M29 101H1V65H0"/>
<path d="M179 87v107M166 87h13m-7 9h7m-7 9h7m-7 9h7m-13 9h13m-7 9h7m-7 9h7m-7 9h7m-13 9h13m-7 9h7m-7 9h7m-7 9h7m-13 9h13" stroke="#a7d8ff"/>
<g transform="translate(110 146)" stroke="#aeeaff" stroke-width="2.5"><path d="M0 -30C-6 -20 -21 -4 -21 7a21 21 0 0 0 42 0C21 -4 6 -20 0 -30Z"/><path d="M-9 6H9"/></g></g></svg>
<div class="read"><small>Nível atual</small><div class="level">—<em>%</em></div><div class="warn"><svg viewBox="0 0 24 24"><path d="M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7v.2"/></svg> Sem leitura</div><p class="note">Aguardando sinal de nível calibrado.</p></div></div>
<div class="row tankfoot"><span>Q1 &nbsp; · &nbsp; Bomba principal</span><b id="pump">Sem leitura</b></div></section>
`
const panel=el('panel')
const cards=[
 ['Reservatório','/reservatorio'],['Relés','/reles'],['Agendas','/agendas'],['Automações','/automacoes'],
 ['Entradas','/bancada'],['Sensores','/sensores'],['Sistema','/sistema'],['Eventos','/historico']]
const put=(id,t)=>{if(el(id).textContent!==t)el(id).textContent=t}
if(home||page==='/reservatorio'){
 panel.innerHTML='<div class="main">'+tank+(home?
 '<section class="card relays"><div class="row"><h2>Estado dos relés</h2><a class="link" href="/reles">Controlar relés →</a></div><div class="totals" id="totals"></div>'+
 names.map((n,i)=>`<a class="out" id="out${i}" href="/reles#c${i}"><span class="num">Q${i+1}</span><svg viewBox="0 0 24 24"><path d="${symbols[i]}"/></svg><b>${n}</b><span class="mode"></span><span class="pill">—</span></a>`).join('')+'</section>':
 '<article class="detail"><h2>Monitoramento da caixa</h2><p>O cálculo de litros e percentual depende de um sensor de nível calibrado. A leitura do ADC é convertida pela tabela de volumes conhecidos.</p><h3 id="raw"></h3><p id="din"></p><div class="line"><a href="/sensores">Calibrar A1 →</a><a href="/reles#c0">Controle da bomba →</a></div></article>')+'</div>'
}
if(home||page==='/sistema'){
 panel.insertAdjacentHTML('beforeend','<div class="line sectionHead"><h2>Serviços</h2><span id="rate">Consultando…</span></div><div id="services">'+cards.map(([n,url],i)=>`<a class="card" href="${url}"><span>${n} ↗</span><strong id="srv${i}">—</strong></a>`).join('')+'</div>')
 if(page==='/sistema')panel.insertAdjacentHTML('beforeend','<article class="detail"><h2>Diagnóstico do controlador</h2><p id="hardware"></p><p>O administrador pode sincronizar o relógio com o dispositivo atual após pausar as agendas e os comandos com prazo. A temperatura é interna ao ESP32.</p><a href="/historico">Consultar eventos →</a></article>')
}
if(page==='/historico'){
 panel.innerHTML='<article class="detail"><div class="line"><h2>Registros da placa</h2><button id="reload">Atualizar</button></div><p>Até 16 registros, do mais recente ao mais antigo. Tempo em segundos desde a inicialização.</p><div id="log"></div></article>'
 el('reload').onclick=loadLog
}
if(page==='/usuarios'){
 panel.innerHTML=`<article class="detail"><h2>Alterar senha</h2><form id="credentials"><label>Conta<select name="role"><option>admin</option><option>operador</option><option>monitor</option></select></label>
 <label>Senha atual do administrador<input name="current" type="password" required autocomplete="current-password"></label>
 <label>Nova senha<input name="next" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label>
 <label>Confirme a nova senha<input name="confirm" type="password" required minlength="12" maxlength="128" autocomplete="new-password"></label>
 <p id="feedback" role="status"></p><button type="submit">Alterar senha</button></form></article>`
 document.querySelector('#credentials').onsubmit=async e=>{
  e.preventDefault()
  const form=e.target,button=form.querySelector('button')
  button.disabled=true
  try{
   const r=await fetch('/senha',{method:'POST',body:new URLSearchParams(new FormData(form))})
   if(r.status===205||r.status===401)return location.replace('/')
   document.querySelector('#feedback').textContent=await r.text()||'Não foi possível confirmar a troca.'
   if(r.ok)form.reset()
  }catch{document.querySelector('#feedback').textContent='Sem confirmação da placa.'}finally{button.disabled=false}
 }

}
function renderPanel(ok){
 const s=state,c=s?.channels||[],on=c.filter(x=>x.on).length,timers=c.filter(x=>x.timer).length
 const plural=(n,label)=>n+' '+label+(n===1?'':'s')
 const level=healthy?convert(s.adc[0],s.cal[0]):null
 if(home||page==='/reservatorio')showTank(level)
 if(page==='/sensores')sensorReadings()
 if(home||page==='/reservatorio')put('pump',ok?c[0].on?'Saída ligada':'Saída desligada':'Sem leitura')
 if(page==='/reservatorio'){
  put('raw',healthy?'A1 · '+s.adc[0]+' mV no ADC':'A1 · Sem leitura')
  put('din',healthy?'D1 · Nível lógico '+(s.di[0]?'alto':'baixo'):'D1 · Sem leitura')
 }
 if(home){
  const totals=ok?'<span class="green">'+plural(on,'ligado')+'</span><span>'+plural(6-on,'desligado')+'</span><span class="blue">'+plural(timers,'programado')+'</span>':'Estado indisponível'
  if(el('totals').innerHTML!==totals)el('totals').innerHTML=totals
  names.forEach((_,i)=>{
   const a=el('out'+i),v=c[i]
   a.classList.toggle('active',!!(ok&&v.timer))
   a.querySelector('.mode').textContent=!ok?'—':v.timer?(s.ready?'Agenda · '+hhmm(v.start)+' – '+hhmm(v.end):'Verificar relógio'):v.input?'Automação · D'+v.input:v.pending?'Aguardando relógio':v.saved&&!v.on?'Agenda pausada':'Manual'
   const label=a.querySelector('.pill')
   label.classList.toggle('on',!!(ok&&v.on))
   label.textContent=ok?v.on?'Ligado':'Desligado':'Sem leitura'
  })
 }
 if(home||page==='/sistema'){
  put('rate',healthy?'Atualização a cada 2 s':'Sem conexão')
  const labels=[level==null?'Sem leitura de nível':pt(level,0)+' L',ok?on+' de 6 ligados':'Sem leitura',!ok?'Sem leitura':!s.ready?'Verificar relógio':plural(timers,'ativa'),ok?plural(c.filter(v=>v.input).length,'ativa'):'Sem leitura',healthy?s.di.filter(Boolean).length+' de 4 altas' :'Sem leitura',healthy?s.cal.filter((v,i)=>v.length&&!s.invalid[i]).length+' de 3 calibrados':'Sem leitura',!healthy?'Indisponível':!s.storage?'Falha na memória':!s.ok?'Falha no expansor':!s.ready?'Verificar relógio':'Operacional',healthy?'Ver registros':'Indisponível']
  labels.forEach((v,i)=>{put('srv'+i,v);el('srv'+i).className=/Sem |Falha|Verificar|Indisponível/.test(v)?'warnText':''})
  if(!home)put('hardware',healthy?'PCA9557 '+(s.ok?'verificado':'com falha')+' · DS3231 '+(s.ready?'em operação':'sem hora válida')+' · Configuração NVS '+(s.storage?'válida':'com falha'):'Sem leitura')
 }
}
let logging=false
async function loadLog(){
 if(logging||document.hidden||page!=='/historico')return
 logging=true
 try{
  const r=await fetch('/eventos',{cache:'no-store',signal:AbortSignal.timeout(4500)})
  if(r.status===401)return location.replace('/')
  if(!r.ok)throw Error()
  const rows=await r.json()
  el('log').replaceChildren(...rows.map(v=>{const row=document.createElement('div');row.textContent=v;return row}))
  if(!rows.length)put('log','Sem eventos registrados.')
 }catch{put('log','Leitura indisponível.')}finally{logging=false}
}
function pt(v,n=1){return v.toLocaleString('pt-BR',{maximumFractionDigits:n})}
function convert(x,points){
 if(!Number.isFinite(x)||!points||points.length<4||x<points[0]||x>points[points.length-2])return null
 for(let k=2;k<points.length;k+=2)if(x<=points[k])return points[k-1]+(x-points[k-2])*(points[k+1]-points[k-1])/(points[k]-points[k-2])
 return null
}
function showTank(liters){
 const valid=liters!==null,percent=liters/200
 const group=el('water'),box=panel.querySelector('.tank')
 box.querySelector('.level').innerHTML=(valid?pt(percent):'—')+'<em>%</em>'
 box.querySelector('.warn').textContent=valid?pt(liters,0)+' litros':'Sem leitura'
 box.querySelector('.note').textContent=valid?'Volume calculado pela calibração de A1.':!healthy?'Sem comunicação com a placa.':state.invalid[0]?'Falha na calibração.':state.cal[0].length?'Sinal fora da faixa calibrada.':'Aguardando calibração de A1.'
 box.classList.toggle('measured',valid)
 group.setAttribute('visibility',valid&&liters>0?'visible':'hidden')
 const y=237-1.83*percent
 el('fill').setAttribute('y',y)
 el('surface').setAttribute('cy',y)
 box.querySelector('g[transform]').setAttribute('visibility',valid?'hidden':'visible')
}
function sensorReadings(){
 const units=['L','% UR','°C']
 for(let i=0;i<3;i++){
  const v=healthy?convert(state.adc[i],state.cal[i]):null
  put('mv'+i,healthy?state.adc[i]+' mV':'Sem leitura')
  put('meas'+i,v!==null?pt(v/(i?10:1),i?1:0)+' '+units[i]:!healthy?'—':state.invalid[i]?'Falha na memória':state.cal[i].length?'Fora da faixa':'Sem calibração')
  el('set'+i).hidden=state?.role!=='admin'
  el('set'+i).disabled=!healthy
 }
 put('spare',healthy?state.adc[3]+' mV':'Sem leitura')
 put('pulses',healthy?pt(state.pulses,0):'Sem leitura')
 if(healthy)put('liveValue','A'+(index+1)+' agora · '+state.adc[index]+' mV no ADC')
 else put('liveValue','Leitura indisponível')
}
let index=0,revision=0
if(page==='/sensores'){
 const sensorNames=['Volume da caixa','Umidade relativa','Temperatura ambiente']
 panel.innerHTML='<div class="sensorGrid">'+sensorNames.map((n,i)=>`<article><div class="line"><small class="eyebrow">A${i+1}</small><span id="mv${i}"></span></div><h3>${n}</h3><strong id="meas${i}">—</strong><button id="set${i}" hidden>Calibrar</button></article>`).join('')+
 '<article><small class="eyebrow">A4</small><h3>Entrada livre</h3><strong id="spare">—</strong>Leitura no ADC</article><article><small class="eyebrow">D3</small><h3>Pulsos recebidos</h3><strong id="pulses">—</strong>Desde a partida</article></div><p class="info">As tensões são medidas no ADC após o divisor. Só calibre com o sensor conectado e referências conhecidas. Uma entrada desconectada também pode apresentar tensão. A calibração é apenas para monitoramento.</p>'+
 `<dialog id="cal"><form id="curve"><h2 id="caltitle"></h2><p id="liveValue"></p><p>Informe de 2 a 8 pontos em ordem crescente de mV. Entre os pontos, a conversão é linear. Fora deles, o valor fica indisponível.</p><div id="points"></div><button type="button" id="addPoint">+ Ponto</button><button type="button" class="danger" id="clearCal">Limpar</button><p role="alert" id="calmsg"></p><div class="line"><button type="button" id="backCal">Cancelar</button><button class="primary">Salvar na placa</button></div></form></dialog>`
 function add(x='',v=''){
  const row=document.createElement('div')
  row.className='point'
  row.innerHTML=`<label>ADC (mV)<input type="number" min="0" max="3300" step="1" required value="${x}"></label><label>${['Litros','% UR','°C'][index]}<input type="number" min="${index===2?-100:0}" max="${[20000,100,200][index]}" step="${index?0.1:1}" required value="${v}"></label><button type="button" title="Capturar mV" aria-label="Capturar leitura">Ler</button><button type="button" aria-label="Excluir ponto">×</button>`
  const [capture,remove]=row.querySelectorAll('button')
  capture.onclick=()=>{if(healthy&&performance.now()-sampled<5500)row.querySelector('input').value=state.adc[index]}
  remove.onclick=()=>{row.remove();el('addPoint').disabled=false}
  el('points').append(row);el('addPoint').disabled=el('points').childElementCount>=8
 }
 sensorNames.forEach((name,i)=>el('set'+i).onclick=()=>{
  index=i;revision=state.calRev
  put('caltitle','A'+(i+1)+' · '+name)
  el('points').replaceChildren();put('calmsg','')
  const a=state.cal[i]
  if(!a.length){add();add()}
  for(let k=0;k<a.length;k+=2)add(a[k],a[k+1]/(i?10:1))
  el('clearCal').hidden=!a.length&&!state.invalid[i]
  sensorReadings();el('cal').showModal()
 })
 el('backCal').onclick=()=>el('cal').close()
 el('addPoint').onclick=()=>add()
 async function commit(clear){
  const points=clear?[]:Array.from(el('points').querySelectorAll('input'),(x,k)=>Math.round(x.valueAsNumber*(index&&k%2?10:1)))
  if(!clear&&points.length<4){put('calmsg','Informe pelo menos dois pontos.');return}
  if(busy)return
  if(!healthy){put('calmsg','Sem comunicação.');return}
  if(!confirm(clear?'Remover a calibração desta entrada?':'Salvar as referências medidas em A'+(index+1)+'?'))return
  const id=++seq;busy=true;el('backCal').disabled=true;el('cal').oncancel=e=>e.preventDefault()
  try{
   const r=await fetch('/calibracao',{method:'POST',body:JSON.stringify({index,revision,points,clear}),signal:AbortSignal.timeout(5500)})
   if(r.status===401)return location.replace('/')
   const msg=await r.text()
   if(id!==seq)return
   if(!r.ok){put('calmsg',msg);return}
   el('cal').close();notice(msg)
  }catch{put('calmsg','Sem confirmação. Reabra e verifique os pontos.')}finally{busy=false;el('backCal').disabled=false;el('cal').oncancel=null;refresh()}
 }
 el('clearCal').onclick=()=>commit(true)
 el('curve').onsubmit=e=>{e.preventDefault();if(!busy)commit(false)}
}

function update(){
 if(document.hidden)return
 if(healthy&&performance.now()-sampled>5500){healthy=false;notice('Dados vencidos. Aguardando a placa.',true);paint()}
 refresh()
}
window.addEventListener('pageshow',update)
document.addEventListener('visibilitychange',()=>{if(!document.hidden){update();loadLog()}})
update();loadLog();setInterval(update,2000)
if(page==='/historico')setInterval(loadLog,5000)

