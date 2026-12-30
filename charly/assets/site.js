(function(){
var top=document.querySelector('.top'),m=document.querySelector('.menu');
if(m){m.addEventListener('click',function(){var a=top.classList.toggle('abierto');m.setAttribute('aria-expanded',a);m.textContent=a?'Cerrar':'Menú'})}
document.querySelectorAll('[data-copiar]').forEach(function(b){b.addEventListener('click',function(){var t=document.getElementById(b.dataset.copiar).innerText;navigator.clipboard.writeText(t).then(function(){var o=b.textContent;b.textContent='Copiado';setTimeout(function(){b.textContent=o},1800)})})});
document.querySelectorAll('form[data-mailto]').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();var l=[];f.querySelectorAll('input,select,textarea').forEach(function(i){if(i.value){var lab=f.querySelector('label[for="'+i.id+'"]');l.push((lab?lab.textContent:i.name)+': '+i.value)}});location.href='mailto:contacto@spark225.com?subject='+encodeURIComponent(f.dataset.mailto)+'&body='+encodeURIComponent(l.join('\n'))})});
var fb=document.querySelectorAll('.filtros button');
fb.forEach(function(b){b.addEventListener('click',function(){fb.forEach(function(x){x.setAttribute('aria-pressed',x===b)});var c=b.dataset.cat;document.querySelectorAll('[data-cat-nota]').forEach(function(n){n.hidden=!(c==='todos'||n.dataset.catNota===c)})})});
document.querySelectorAll('[role=tablist]').forEach(function(tl){var ts=tl.querySelectorAll('[role=tab]');ts.forEach(function(t){t.addEventListener('click',function(){ts.forEach(function(x){var on=x===t;x.setAttribute('aria-selected',on);document.getElementById(x.getAttribute('aria-controls')).hidden=!on});history.replaceState(null,'','#'+t.id.replace('tab-',''))})});var h=location.hash.slice(1);var d=h&&document.getElementById('tab-'+h);if(d)d.click()});
})();
(function(){
var quieto=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var top=document.querySelector('.top');
function onScroll(){top&&top.classList.toggle('scroll',scrollY>20)}
addEventListener('scroll',onScroll,{passive:true});onScroll();
})();
// barra «Soy / Necesito»: farma (inicio) y médicos (/medicos/). Las opciones dependen del perfil.
(function(){
var N={
farma:{
medir:['Medir el impacto de mis campañas en la prescripción','servicios/#medicion','Servicio: Medición de punta a punta'],
roi:['Demostrar el retorno de la inversión ante la dirección','blog/roi-marketing-farmaceutico/','Guía: retorno de la inversión en marketing farmacéutico'],
plan:['Definir la estrategia y el plan de marca del año','servicios/#asesoria','Servicio: Asesoría 1 a 1 con diagnóstico'],
lanz:['Preparar el lanzamiento de un producto','servicios/#estrategia','Servicio: Lanzamientos y estrategia de marca'],
repre:['Actualizar el modelo de visita médica','blog/representante-medico/','Guía: el nuevo rol del representante médico'],
ia:['Implementar IA en el equipo con lineamientos claros','servicios/#ia','Servicio: IA para equipos comerciales y de marketing'],
iaguia:['Entender qué puede hacer la IA en la industria farmacéutica','blog/inteligencia-artificial-industria-farmaceutica/','Guía: IA en la industria farmacéutica'],
conf:['Una conferencia o taller para mi equipo','conferencias/','Conferencias y talleres: temas y formatos'],
evento:['Invitar a Charly como ponente','conferencias/#invitar','Formulario de invitación a eventos'],
mercado:['Conocer el panorama del marketing farmacéutico en México','blog/marketing-farmaceutico-mexico/','Guía: marketing farmacéutico en México'],
diag:['Identificar por dónde empezar','diagnosticos/','Diagnóstico de estrategia digital (gratuito)'],
sesion:['Agendar una sesión de 20 minutos','servicios/#sesion','Sesión de ruta: 20 minutos por videollamada']},
med:{
agenda:['Atraer más pacientes nuevos','blog/marketing-para-medicos/','Guía: marketing para médicos'],
confirmar:['Reducir citas no confirmadas o perdidas','herramientas/#whatsapp','Herramienta: plantilla de confirmación por WhatsApp'],
costo:['Calcular cuánto me cuesta un paciente nuevo','herramientas/#costo','Herramienta: calculadora de costo por paciente'],
regreso:['Que los pacientes regresen a su seguimiento','blog/pacientes-que-no-regresan-segunda-cita/','Guía: pacientes que no regresan a la segunda cita'],
primera:['Preparar al paciente antes de su primera consulta','herramientas/#consulta','Herramienta: lista para antes de la primera consulta'],
resena:['Responder una reseña negativa','herramientas/#resena','Herramienta: respuesta a una reseña negativa'],
cofepris:['Hacer publicidad que cumpla con COFEPRIS','blog/aviso-de-publicidad-cofepris-medicos/','Guía: aviso de publicidad COFEPRIS'],
servicio:['Contratar apoyo profesional de marketing','servicios/#clinicas','Servicio: marketing para consultorios y clínicas (Spark225)'],
diag:['Identificar por dónde empezar','diagnosticos/#consultorio','Diagnóstico del consultorio (gratuito)']}};
var P={
farma:{pm:['medir','plan','lanz','roi','ia','mercado','diag','sesion'],dir:['roi','medir','plan','ia','conf','diag','sesion'],fv:['repre','ia','conf','medir','diag','sesion'],mr:['ia','iaguia','lanz','conf','diag','sesion'],ev:['evento','conf','sesion']},
med:{esp:['agenda','confirmar','regreso','cofepris','costo','resena','servicio','diag'],gen:['agenda','confirmar','regreso','cofepris','costo','resena','servicio','diag'],dir:['agenda','costo','confirmar','regreso','cofepris','resena','servicio','diag'],rec:['confirmar','primera','resena','regreso','diag']}};
document.querySelectorAll('.ruta-bar').forEach(function(f){
var r=f.dataset.ruta,base=f.dataset.base||'',soy=f.querySelector('.rb-soy'),q=f.querySelector('.rb-quiero'),d=f.querySelector('.rb-destino');
function destino(){var n=N[r][q.value];if(d)d.textContent='Te llevamos a: '+n[2]}
function llena(){q.replaceChildren();P[r][soy.value].forEach(function(k){var e=document.createElement('option');e.value=k;e.textContent=N[r][k][0];q.appendChild(e)});destino()}
soy.addEventListener('change',llena);q.addEventListener('change',destino);llena();
f.addEventListener('submit',function(e){e.preventDefault();location.href=base+N[r][q.value][1]});
});
})();
