(()=>{
 const old=document.querySelector('body>header')
 if(!old)return
 const slot=document.createElement('div')
 document.body.prepend(slot)
 const ui=slot.attachShadow({mode:'open'})
 const paths={
 relay:'M4 7h16M4 17h16M7 4v6M16 14v6',
 input:'M2 12h5l3-8 4 16 3-8h5',
 lab:'M8 3h8M10 3v6l-6 10q-1 2 2 2h12q3 0 2-2L14 9V3M8 14h8',
 user:'M15 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 20v-2a7 5 0 0 1 14 0v2',
 exit:'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5',
 down:'M6 9l6 6 6-6',menu:'M3 6h18M3 12h18M3 18h18',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 bolt:'M13 2 4 14h7l-1 8 10-13h-8z',
 list:'M8 5h13M8 12h13M8 19h13M3 5h.2M3 12h.2M3 19h.2'}
 const icon=k=>'<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
 const path=location.pathname==='/index.html'?'/':location.pathname
 const link=([href,name,k])=>'<a href="'+href+'" '+(path===href?'class="active" aria-current="page"':'')+'>'+icon(k)+name+'</a>'
 const actual=[['/','Home','home'],['/reles','Relés','relay'],['/agendas','Agendas','clock'],['/bancada','Entradas','input']].map(link).join('')
 const extra=[['/reservatorio','Reservatório','lab'],['/sensores','Sensores','input'],['/automacoes','Automações','bolt'],['/sistema','Sistema','input'],['/historico','Eventos','list']]
 const more=extra.map(link).join('')
 ui.innerHTML=`<style>
 :host{display:block;background:#0c254d;color:white;font:14px/1.35 "Segoe UI",Arial,sans-serif;position:relative;z-index:10;box-shadow:0 2px 9px #11284912}
 *{box-sizing:border-box}button,a{border:0;font:inherit;background:none;color:inherit;cursor:pointer;display:flex;align-items:center;gap:8px;text-decoration:none;padding:10px 13px;border-radius:8px;font-weight:500;text-align:left;white-space:nowrap}
 button:focus-visible,a:focus-visible{outline:2px solid #56b1ed}svg{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round;flex:none}
 .bar,.brand,.links{display:flex;align-items:center}.bar{margin:auto;max-width:1210px;min-height:72px;gap:30px;padding:0 20px}.brand{gap:15px;font-weight:650;font-size:16px;letter-spacing:-.4px;white-space:nowrap}.brand img{width:105px}.brand span{border-left:1px solid #ffffff48;padding-left:14px}
 .links{gap:4px;color:#c5d3e8}.links a:hover,.links button:hover,.account:hover,#mobile:hover,[aria-expanded=true]{background:#ffffff14;color:white}
 .links .active{color:white;background:#ffffff14;position:relative}.links .active:after{content:'';position:absolute;bottom:-14px;left:12px;right:12px;height:3px;background:#ff4756;border-radius:3px 3px 0 0}
 .right{margin-left:auto;display:flex;align-items:center;gap:16px}.account{padding:6px 8px;text-transform:capitalize}.avatar{width:31px;height:31px;border-radius:50%;display:grid;place-items:center;background:#274777;color:#e3edff;border:1px solid #456083;font-weight:600}
 .menu{position:absolute;top:calc(100% - 3px);background:white;border:1px solid #e0e6ef;border-radius:14px;box-shadow:0 14px 40px #071f4726;color:#193153;padding:8px;min-width:220px;max-width:calc(100vw - 24px);max-height:80vh;overflow:auto}
 .menu a,.menu button{width:100%;min-height:43px}.menu a:hover,.menu button:hover,.menu .active{background:#edf4fc;color:#164c91}.menu svg{color:#506989}.menu small{display:block;color:#63728b;font:700 10px/1.5 "Segoe UI",Arial;letter-spacing:1.4px;padding:9px 12px 6px;text-transform:uppercase}.menu form{border-top:1px solid #e5eaf2;margin:4px 0 0;padding-top:4px}.menu form button,.menu form svg{color:#a81e32}
 .context{font-size:11px;display:flex;align-items:center;gap:6px;letter-spacing:.4px;color:#cfdbef}.context:before{content:'';width:7px;height:7px;border-radius:50%;background:#92a5bf}
 #mobile,[hidden]{display:none!important}
 @media(max-width:1100px){.context{display:none}.bar{gap:12px}.brand img{width:84px}.links a,.links button{padding:10px 8px}}
 @media(max-width:920px){.links{display:none}#mobile{display:flex!important;padding:9px}.bar{padding:0 12px;min-height:62px;gap:9px}.brand{font-size:14px;gap:9px}.brand img{width:79px}.brand span{padding-left:9px}.account .name,.account>svg{display:none}.right{gap:0}.account{padding:4px}.menu{left:12px!important;right:12px}}
 </style><div class="bar"><button id="mobile" aria-label="Abrir menu" aria-expanded="false" aria-controls="drawer">${icon('menu')}</button><div class="brand"><img alt="LSA" src="/web/lsa.png"><span>Micro CLP</span></div>
 <div class="links">${actual}<button aria-expanded="false" aria-controls="extra" class="${extra.some(x=>x[0]===path)?'active':''}">${icon('list')}Serviços ${icon('down')}</button></div><div class="menu" id="extra" hidden>${more}</div>
 <div class="right"><span class="context">PLC-100 V1</span><button class="account" aria-label="Conta e saída" aria-controls="account" aria-expanded="false"><span class="avatar">•</span><span class="name">Conta</span>${icon('down')}</button></div></div>
 <div class="menu" id="drawer" hidden>${actual}${more}</div>
 <div class="menu" id="account" hidden><small id="who">Conta</small><a id="integration" href="/integracoes" hidden>${icon("relay")}Integrações</a><a id="users" href="/usuarios" hidden>${icon("user")}Usuários</a><form method="post" action="/sair"><button>${icon('exit')}Sair</button></form></div>`
 const $=s=>ui.querySelector(s)

 old.style.setProperty('display','none','important')

 let opened=null
 function close(){if(opened){opened.setAttribute('aria-expanded','false');$('#'+opened.getAttribute('aria-controls')).hidden=true;opened=null}}
 ui.addEventListener('click',e=>{
  const b=e.target.closest('button[aria-controls]')
  if(b){
   const was=b===opened;close();if(was)return
   opened=b;b.setAttribute('aria-expanded','true')
   const m=$('#'+b.getAttribute('aria-controls'));m.hidden=false
   m.style.left=Math.max(12,Math.min(b.getBoundingClientRect().left,innerWidth-m.offsetWidth-16))+'px'
  }
 })
 document.addEventListener('click',e=>{if(!e.composedPath().includes(slot))close()})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){opened?.focus();close()}})
 window.addEventListener('resize',close)
 function role(r){
  $('#users').hidden=$('#integration').hidden=r!=='admin'
  if(!r)return
  $('.name').textContent=r;$('.avatar').textContent=r[0].toUpperCase();$('#who').textContent=r
 }
 const account=document.getElementById('role')
 role(account?.textContent)
 if(account)new MutationObserver(()=>role(account.textContent)).observe(account,{childList:true})
 else fetch('/api/reles').then(r=>r.json()).then(j=>role(j.role)).catch(()=>{})

 let last=0
 for(const ev of ['pointerdown','keydown'])document.addEventListener(ev,()=>{
  if(Date.now()-last>15000){last=Date.now();fetch('/atividade',{method:'POST'}).catch(()=>{})}
 })
})()
