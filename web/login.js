if(location.protocol==='file:'){
 document.getElementById('intro').textContent='Abra o IP da placa no navegador para entrar.'
}else{
 const q=s=>document.querySelector(s),form=q('form')
 form.hidden=false
 q('#intro').textContent='Informe seu usuário e senha para continuar.'
 q('#show').onchange=e=>{form.querySelectorAll('input:not([type=checkbox]):not(#user)').forEach(el=>el.type=e.target.checked?'text':'password')}
 form.onsubmit=async e=>{
  e.preventDefault()
  q('button').disabled=true
  try{
   const r=await fetch(form.action,{method:'POST',body:new URLSearchParams(new FormData(form))})
   if(r.ok){form.reset();history.replaceState(null,'','/');location.reload();return}
   q('#msg').textContent=await r.text()
  }catch{q('#msg').textContent='Placa indisponível. Confira a rede local.'}
  q('button').disabled=false
 }
}
