'use strict';
const $=id=>document.getElementById(id);
const KEY='epp-check-v4';
let state;
try{state=JSON.parse(localStorage.getItem(KEY))||{};}catch{state={};}
state.profile ||= null;state.schedules ||= [];state.history ||= [];
let currentLab=0,selected=[];
let missingAlertItem=null;
let authenticated=false,editingProfile=false;
async function digestPassword(password,salt){const bytes=new TextEncoder().encode(salt+":"+password);const digest=await crypto.subtle.digest("SHA-256",bytes);return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");}
function makeSalt(){return Array.from(crypto.getRandomValues(new Uint8Array(16))).map(x=>x.toString(16).padStart(2,"0")).join("");}
const days=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const save=()=>localStorage.setItem(KEY,JSON.stringify(state));
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function start(){
 const exists=!!state.profile;
 const needsSetup=exists&&!state.auth;
 const showProfile=!exists||needsSetup||editingProfile;
 $('profileScreen').classList.toggle('hidden',!showProfile);
 $('loginScreen').classList.toggle('hidden',showProfile||!exists||authenticated);
 $('homeScreen').classList.toggle('hidden',!authenticated||showProfile);
 $('bottomNav').classList.toggle('hidden',!authenticated||showProfile);
 $('editProfile').classList.toggle('hidden',!authenticated||showProfile);
 $('logout').classList.toggle('hidden',!authenticated||showProfile);
 if(showProfile){
  $('studentPassword').required=!state.auth;
  $('passwordHint').textContent=needsSetup?'Tu perfil anterior no tenía clave. Crea una para continuar.':editingProfile?'Deja la clave vacía para conservar la actual.':'La clave se guarda como huella digital local; no es una cuenta institucional.';
  $('profileSubmit').textContent=editingProfile?'Guardar cambios':'Guardar y comenzar';
 }
 if(exists&&!authenticated&&!showProfile)$('loginGreeting').textContent='¡Hola, '+state.profile.name+'!';
 if(authenticated&&!showProfile)render();
}
function render(){ $('greeting').textContent='¡Hola, '+state.profile.name+'! 👋';renderChecks();renderSchedules();renderHistory();checkUpcomingAlerts();}
function renderChecks(){const R=MATRIZ_EPP[currentLab];$('labSelect').value=String(currentLab);$('checklist').innerHTML=R.map((r,i)=>r?`<div class="checkRow"><label class="check"><input type="checkbox" data-epp="${i}" ${selected.includes(i)?'checked':''}><span>${escapeHTML(ELEMENTOS[i])}</span></label><button type="button" class="missingChoice" data-missing="${i}">No lo tengo</button></div>`:'').join('');$('checklist').insertAdjacentHTML('beforeend',`<p class="hint">${escapeHTML(LABORATORIOS[currentLab].nota)}</p>`);$('checklist').querySelectorAll('input').forEach(input=>input.addEventListener('change',e=>{const i=Number(e.target.dataset.epp);selected=e.target.checked?[...selected,i]:selected.filter(x=>x!==i);renderProgress();if(!e.target.checked)showMissingAlert(i);else if(missingAlertItem===i)hideMissingAlert();}));$('checklist').querySelectorAll('[data-missing]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.missing);selected=selected.filter(x=>x!==i);renderChecks();showMissingAlert(i);});renderProgress();}
function hideMissingAlert(){missingAlertItem=null;$('missingAlert').classList.add('hidden');}
function showMissingAlert(i){
 missingAlertItem=i;
 const lab=LABORATORIOS[currentLab].nombre;
 $('missingAlertText').textContent='No tienes '+ELEMENTOS[i]+' para '+lab+'. Consíguelo antes de la práctica y sigue las indicaciones del docente. No ingreses sin los EPP exigidos.';
 $('missingAlert').classList.remove('hidden');
 showToast('🚨 ¡Te falta '+ELEMENTOS[i]+'! Elige WhatsApp, correo o alarma.');
 $('missingAlert').scrollIntoView({behavior:'smooth',block:'nearest'});
}
function missingReminderMessage(){
 const lab=LABORATORIOS[currentLab].nombre;
 const item=missingAlertItem===null?'EPP pendiente':ELEMENTOS[missingAlertItem];
 return `Recordatorio EPP Check\nLaboratorio: ${lab}\nMe falta: ${item}\nDebo conseguirlo antes de la práctica y confirmar los requisitos con el docente.`;
}
function makeSingleICS(date,title,description){
 const end=new Date(date.getTime()+15*60000);
 const stamp=d=>[d.getUTCFullYear(),String(d.getUTCMonth()+1).padStart(2,'0'),String(d.getUTCDate()).padStart(2,'0')].join('')+'T'+[d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds()].map(x=>String(x).padStart(2,'0')).join('')+'Z';
 const esc=v=>String(v).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
 const content=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//EPP Check//ABPro ES','BEGIN:VEVENT','UID:epp-'+Date.now()+'@eppcheck.local','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(date),'DTEND:'+stamp(end),'SUMMARY:'+esc(title),'DESCRIPTION:'+esc(description),'BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY','DESCRIPTION:'+esc(title),'END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');
 const url=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='alarma-epp-faltante.ics';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function showToast(message){let el=$('alertToast');if(!el){el=document.createElement('div');el.id='alertToast';el.className='alertToast';el.setAttribute('role','alert');el.innerHTML='<button type="button" aria-label="Cerrar aviso">✕</button><span></span>';document.body.appendChild(el);el.querySelector('button').onclick=()=>el.hidden=true;}el.querySelector('span').textContent=message;el.hidden=false;}
function renderProgress(){const e=evaluarEPP(currentLab,selected);$('progress').innerHTML=`<div style="width:${e.porcentaje??0}%"></div>`;const missing=e.faltantes.length;const headline=missing?'⛔ VERIFICACIÓN INCOMPLETA':'✅ EPP VERIFICADOS';const message=missing?'NO INGRESES al laboratorio hasta contar con todos los EPP exigidos y seguir las indicaciones del docente.':'Has marcado todos los EPP de esta lista. Esto NO autoriza el ingreso: sigue las instrucciones del docente.';$('result').innerHTML=`<div class="resultBox ${missing?'danger':'ok'}"><strong>${headline}</strong><b>${e.presentes}/${e.requeridos} verificados · ${e.porcentaje===null?'No aplica':e.porcentaje.toFixed(0)+'%'}</b><div>${missing?'Te falta: '+escapeHTML(e.faltantes.join(', '))+'. ':''}${message}</div></div>`;renderMathLive(e);}
function renderMathLive(e){
 const m=matematicasBasicas(e.requeridos,e.presentes);
 const target=$('mathLive');if(!target)return;
 if(m.pendiente===null){target.innerHTML='<p>No hay requisitos definidos para este laboratorio.</p>';return;}
 const k=Number(m.pendiente.toFixed(2));
 target.innerHTML=`<div class="mathTile"><span class="mathLabel">1 · FUNCIÓN LINEAL</span><div class="mathFormula">f(x) = ${k} · x</div><p>m = 100 ÷ ${e.requeridos} = ${k}; x = ${e.presentes} EPP disponibles</p><div class="mathResult">f(${e.presentes}) = ${m.porcentaje.toFixed(0)} %</div></div><div class="mathTile"><span class="mathLabel">2 · ECUACIÓN DE PRIMER GRADO</span><div class="mathFormula">x = ${e.requeridos} − ${e.presentes}</div><div class="mathResult">x = ${m.faltantes} EPP faltante${m.faltantes===1?'':'s'}</div></div><p class="hint">En esta función x solo toma valores enteros de 0 a ${e.requeridos}. Los porcentajes no certifican seguridad.</p>`;
}
function renderMathWeekly(){
 const target=$('mathWeekly');if(!target)return;
 const list=sortedSchedules();
 if(!list.length){target.innerHTML='<p class="hint">Agrega un horario semanal para ver las próximas cuatro fechas calculadas.</p>';return;}
 const s=list[0], fechas=fechasSemanales(s.next,4);
 const fmt=d=>d.toLocaleDateString('es-CL',{day:'2-digit',month:'short'});
 target.innerHTML=`<p class="hint">Ejemplo con tu próximo horario: ${escapeHTML(LABORATORIOS[s.lab].nombre)}</p><div class="mathWeekGrid">${fechas.map((d,i)=>`<div class="mathWeek"><small>Clase ${i+1}</small><b>${fmt(d)}</b><small>a${i+1} = a₁ + ${i} · 7</small></div>`).join('')}</div><p class="hint">El calendario usa una repetición semanal real; los avisos con la aplicación cerrada dependen del calendario del celular.</p>`;
}
function checkUpcomingAlerts(){const now=new Date();const matches=sortedSchedules().map(s=>({...s,minutes:(s.next-now)/60000})).filter(s=>s.minutes>=0&&s.minutes<=Number(s.lead));const el=$('classAlert');if(!el)return;if(!matches.length){el.className='classAlert';el.textContent=state.schedules.length?'No hay clases dentro del periodo de aviso. Para alertas con la app cerrada, agrega cada horario al calendario.':'Agrega un horario para configurar recordatorios.';return;}const s=matches[0],req=MATRIZ_EPP[s.lab].flatMap((r,i)=>r?[ELEMENTOS[i]]:[]);el.className='classAlert urgent';el.innerHTML=`<b>🔔 ¡NO OLVIDES TUS EPP!</b><div>Próximo laboratorio: ${escapeHTML(LABORATORIOS[s.lab].nombre)} (${escapeHTML(days[s.day])} ${escapeHTML(s.time)}).</div><div>Revisa: ${escapeHTML(req.join(', '))}.</div><button type="button" id="alertReview">Revisar mis EPP</button>`;$('alertReview').onclick=()=>{currentLab=s.lab;selected=[];hideMissingAlert();renderChecks();$('checklist').scrollIntoView({behavior:'smooth',block:'center'});};const key='notice-'+s.id+'-'+s.next.toDateString();if(!sessionStorage.getItem(key)){showToast('🔔 ¡No olvides tus EPP! '+LABORATORIOS[s.lab].nombre+' comienza pronto.');sessionStorage.setItem(key,'1');}}
function nextDate(s,from=new Date()){const [h,m]=s.time.split(':').map(Number);const d=new Date(from);d.setHours(h,m,0,0);let delta=(Number(s.day)-d.getDay()+7)%7;d.setDate(d.getDate()+delta);if(d<=from)d.setDate(d.getDate()+7);return d;}
function sortedSchedules(){return state.schedules.map(s=>({...s,next:nextDate(s)})).sort((a,b)=>a.next-b.next);}
function renderSchedules(){const list=sortedSchedules();renderMathWeekly();$('nextClass').innerHTML=list.length?`<b>${escapeHTML(LABORATORIOS[list[0].lab].nombre)}</b><br>${escapeHTML(days[list[0].day])} · ${escapeHTML(list[0].time)}<br><small>Próxima clase: ${list[0].next.toLocaleDateString('es-CL',{day:'numeric',month:'long'})}</small>`:'<span class="empty">Aún no has agregado horarios.</span>';$('scheduleList').innerHTML=list.length?list.map(s=>`<div class="item"><strong>${escapeHTML(LABORATORIOS[s.lab].nombre)}</strong><small>${days[s.day]} · ${escapeHTML(s.time)} · Aviso ${Number(s.lead)>=1440?'1 día':Number(s.lead)/60+' h'} antes</small><div class="actions"><button data-calendar="${s.id}">📅 Calendario</button><button data-whatsapp="${s.id}">WhatsApp</button><button data-delete="${s.id}">Eliminar</button></div></div>`).join(''):'<p class="empty">Sin horarios registrados.</p>';$('scheduleList').querySelectorAll('[data-calendar]').forEach(b=>b.onclick=()=>downloadICS(findSchedule(b.dataset.calendar)));$('scheduleList').querySelectorAll('[data-whatsapp]').forEach(b=>b.onclick=()=>shareWhatsApp(findSchedule(b.dataset.whatsapp)));$('scheduleList').querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{if(confirm('¿Eliminar este horario?')){state.schedules=state.schedules.filter(s=>s.id!==b.dataset.delete);save();renderSchedules();checkUpcomingAlerts();}});}
function findSchedule(id){return state.schedules.find(s=>s.id===id);}
function shareWhatsApp(s){const lab=LABORATORIOS[s.lab];const req=MATRIZ_EPP[s.lab].flatMap((r,i)=>r?[ELEMENTOS[i]]:[]);const msg=`Recordatorio EPP Check\nLaboratorio: ${lab.nombre}\nHorario: ${days[s.day]} ${s.time}\nRevisar antes de la clase:\n${req.map(x=>'• '+x).join('\n')}\nConfirma los EPP con tu docente.`;window.open('https://wa.me/?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer');}
function downloadICS(s){const date=nextDate(s);const end=new Date(date.getTime()+60*60*1000);const stamp=d=>[d.getUTCFullYear(),String(d.getUTCMonth()+1).padStart(2,'0'),String(d.getUTCDate()).padStart(2,'0')].join('')+'T'+[d.getUTCHours(),d.getUTCMinutes(),d.getUTCSeconds()].map(x=>String(x).padStart(2,'0')).join('')+'Z';const lab=LABORATORIOS[s.lab];const req=MATRIZ_EPP[s.lab].flatMap((r,i)=>r?[ELEMENTOS[i]]:[]);const esc=s=>String(s).replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');const content=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//EPP Check//ES','BEGIN:VEVENT','UID:'+s.id+'@eppcheck.local','DTSTAMP:'+stamp(new Date()),'DTSTART:'+stamp(date),'DTEND:'+stamp(end),'RRULE:FREQ=WEEKLY','SUMMARY:'+esc('Laboratorio: '+lab.nombre),'DESCRIPTION:'+esc('Revisar EPP: '+req.join(', ')+'. Confirmar con docente.'),'BEGIN:VALARM','TRIGGER:-PT'+Number(s.lead)+'M','ACTION:DISPLAY','DESCRIPTION:Revisar EPP antes del laboratorio','END:VALARM','END:VEVENT','END:VCALENDAR'].join('\r\n');const blob=new Blob([content],{type:'text/calendar;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='recordatorio-epp.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function renderHistory(){$('historyList').innerHTML=state.history.length?state.history.slice(0,6).map(h=>`<div class="item"><strong>${escapeHTML(LABORATORIOS[h.lab].nombre)} · ${h.percent}%</strong><small>${new Date(h.date).toLocaleString('es-CL')} · ${h.missing} pendientes</small></div>`).join(''):'<p class="empty">Todavía no hay verificaciones.</p>';}
$('profileForm').onsubmit=async e=>{
 e.preventDefault();
 const password=$('studentPassword').value;
 if(!state.auth&&!password){showToast('Crea una clave para continuar.');return;}
 if(password&&password.length<6){showToast('La clave debe tener al menos 6 caracteres.');return;}
 if(!crypto?.subtle){showToast('Para crear una clave, abre la app desde HTTPS o localhost.');return;}
 state.profile={name:$('studentName').value.trim(),career:$('studentCareer').value.trim(),campus:$('studentCampus').value.trim()};
 if(password){const salt=makeSalt();state.auth={salt,hash:await digestPassword(password,salt)};}
 authenticated=true;editingProfile=false;$('studentPassword').value='';save();start();
};
$('loginForm').onsubmit=async e=>{
 e.preventDefault();const {salt,hash}=state.auth||{};
 if(!salt||!hash)return;
 const actual=await digestPassword($('loginPassword').value,salt);
 if(actual!==hash){$('loginError').textContent='Clave incorrecta. Inténtalo nuevamente.';return;}
 $('loginPassword').value='';$('loginError').textContent='';authenticated=true;start();
};
$('logout').onclick=()=>{authenticated=false;editingProfile=false;selected=[];hideMissingAlert();if($('scannerDialog').open)closeScan();start();};
$('editProfile').onclick=()=>{editingProfile=true;const p=state.profile;$('studentName').value=p.name;$('studentCareer').value=p.career;$('studentCampus').value=p.campus;$('studentPassword').value='';start();};
for(const id of ['labSelect','scheduleLab'])$(id).innerHTML=LABORATORIOS.map((l,i)=>`<option value="${i}">${escapeHTML(l.nombre)}</option>`).join('');
$('labSelect').onchange=e=>{currentLab=Number(e.target.value);selected=[];hideMissingAlert();renderChecks();};
$('saveCheck').onclick=()=>{const e=evaluarEPP(currentLab,selected);state.history.unshift({lab:currentLab,date:new Date().toISOString(),percent:Math.round(e.porcentaje??0),missing:e.faltantes.length});state.history=state.history.slice(0,30);save();renderHistory();if(e.faltantes.length){const first=MATRIZ_EPP[currentLab].findIndex((r,i)=>r&&!selected.includes(i));showMissingAlert(first);}else{hideMissingAlert();showToast('✅ Lista verificada. Sigue las indicaciones del docente.');}};
$('missingWhatsapp').onclick=()=>{if(missingAlertItem===null)return;window.open('https://wa.me/?text='+encodeURIComponent(missingReminderMessage()),'_blank','noopener,noreferrer');};
$('missingEmail').onclick=()=>{if(missingAlertItem===null)return;const subject='Recordatorio EPP faltante · '+LABORATORIOS[currentLab].nombre;window.location.href='mailto:?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(missingReminderMessage());};
$('missingCalendar').onclick=()=>{
 if(missingAlertItem===null)return;
 const now=new Date(),lab=currentLab;
 const upcoming=sortedSchedules().find(s=>s.lab===lab);
 const suggested=upcoming?new Date(upcoming.next.getTime()-60*60000):new Date(now.getTime()+60*60000);
 const chosen=suggested>now?suggested:new Date(now.getTime()+60*60000);
 const pad=n=>String(n).padStart(2,'0');
 $('reminderAt').value=`${chosen.getFullYear()}-${pad(chosen.getMonth()+1)}-${pad(chosen.getDate())}T${pad(chosen.getHours())}:${pad(chosen.getMinutes())}`;
 $('reminderDetail').textContent='Pendiente: '+ELEMENTOS[missingAlertItem]+' · '+LABORATORIOS[currentLab].nombre;
 $('reminderDialog').showModal();
};
$('closeReminder').onclick=()=>$('reminderDialog').close();
function reminderValues(){
 if(missingAlertItem===null)return null;
 const d=new Date($('reminderAt').value);
 if(!Number.isFinite(d.getTime())||d<=new Date()){showToast('Elige una fecha y hora futuras.');return null;}
 return {date:d,title:'¡Conseguir EPP! '+ELEMENTOS[missingAlertItem],description:missingReminderMessage()};
}
function calendarStamp(d){return d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');}
$('reminderForm').onsubmit=e=>{
 e.preventDefault();const v=reminderValues();if(!v)return;
 const end=new Date(v.date.getTime()+15*60000);
 const params=new URLSearchParams({action:'TEMPLATE',text:v.title,dates:calendarStamp(v.date)+'/'+calendarStamp(end),details:v.description});
 const url='https://calendar.google.com/calendar/render?'+params.toString();
 // Acción directa del usuario: no se crean alarmas sin su confirmación.
 const opened=window.open(url,'_blank','noopener,noreferrer');
 if(!opened){showToast('Si no se abrió Google Calendar, permite ventanas emergentes o usa el archivo .ics.');}
 else showToast('En Google Calendar, revisa la notificación y pulsa Guardar.');
};
$('downloadReminderICS').onclick=()=>{const v=reminderValues();if(!v)return;makeSingleICS(v.date,v.title,v.description);showToast('Descarga realizada: importa el .ics y comprueba que la alerta esté activada.');};
$('addClass').onclick=()=>$('scheduleDialog').showModal();$('closeDialog').onclick=()=>$('scheduleDialog').close();
$('scheduleForm').onsubmit=e=>{e.preventDefault();state.schedules.push({id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,7),lab:Number($('scheduleLab').value),day:Number($('scheduleDay').value),time:$('scheduleTime').value,lead:Number($('scheduleLead').value)});save();$('scheduleDialog').close();renderSchedules();checkUpcomingAlerts();if(confirm('Horario guardado. ¿Quieres descargar el recordatorio semanal para agregarlo al calendario de tu celular?'))downloadICS(state.schedules[state.schedules.length-1]);};
const targets={home:'.hero',schedule:'#scheduleList',check:'#checklist',history:'#historyList'};document.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>document.querySelector(targets[b.dataset.jump]).scrollIntoView({behavior:'smooth',block:'center'}));
start();
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});

window.addEventListener('focus',()=>{if(authenticated)checkUpcomingAlerts();});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&authenticated)checkUpcomingAlerts();});setInterval(()=>{if(authenticated&&!document.hidden)checkUpcomingAlerts();},60000);

// Escáner de DEMOSTRACIÓN: NO realiza detección por IA ni valida EPP reales.
let scannerStream=null,scanTimer=null,scanIteration=0;
$('scannerLab').innerHTML=LABORATORIOS.map((l,i)=>`<option value="${i}">${escapeHTML(l.nombre)}</option>`).join('');
$('openScanner').onclick=async()=>{ $('scannerLab').value=String(currentLab);$('scannerOutput').innerHTML='';$('scannerDialog').showModal();if(navigator.mediaDevices?.getUserMedia){try{scannerStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:false});if(!$('scannerDialog').open){scannerStream.getTracks().forEach(t=>t.stop());scannerStream=null;return;}$('scanVideo').srcObject=scannerStream;$('scanView').classList.add('cameraOn');$('scanPlaceholder').style.display='none';}catch{$('scanPlaceholder').querySelector('small').textContent='Cámara no disponible. La demostración funciona igualmente.';}}};
function closeScan(){clearTimeout(scanTimer);if(scannerStream){scannerStream.getTracks().forEach(t=>t.stop());scannerStream=null;}$('scanVideo').srcObject=null;$('scanView').classList.remove('cameraOn');$('scanPlaceholder').style.display='';$('scannerDialog').close();}
$('closeScanner').onclick=closeScan;$('scannerDialog').addEventListener('close',()=>{clearTimeout(scanTimer);if(scannerStream){scannerStream.getTracks().forEach(t=>t.stop());scannerStream=null;}$('scanVideo').srcObject=null;$('scanView').classList.remove('cameraOn');$('scanPlaceholder').style.display='';});
$('runScanner').onclick=()=>{clearTimeout(scanTimer);$('scannerOutput').innerHTML='<div class="scanWait">✦ Preparando resultado simulado…</div>';const lab=Number($('scannerLab').value),req=MATRIZ_EPP[lab].flatMap((r,i)=>r?[i]:[]);scanTimer=setTimeout(()=>{const missingIndex=req[scanIteration%req.length];scanIteration++;const selectedDemo=req.filter(i=>i!==missingIndex);const result=evaluarEPP(lab,selectedDemo);$('scannerOutput').innerHTML=`<div class="scanResult"><h3>Resultado de ejemplo · ${result.porcentaje.toFixed(0)}%</h3><small>Escenario simulado; no corresponde a lo que muestra la cámara.</small><ul>${req.map(i=>`<li class="${i===missingIndex?'bad':'good'}">${i===missingIndex?'✕ Falta (simulado):':'✓ Presente (simulado):'} ${escapeHTML(ELEMENTOS[i])}</li>`).join('')}</ul><p class="bad">⛔ No ingreses al laboratorio si te falta algún EPP exigido. Sigue las instrucciones del docente.</p><small>El porcentaje se calcula con la función lineal f(x) = (100 ÷ total requerido) · x.</small></div>`;},1100);};
$('retryScanner').onclick=()=>{$('scannerOutput').innerHTML='';};
