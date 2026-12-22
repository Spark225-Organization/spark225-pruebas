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
// apariciones al desplazarse
var sel='.intro,.fila,.nota,.creo>div,.puntos li,.formatos>div,.herr,.diag,.destacado .lista>*,.charla>div,.bio>div';
var els=document.querySelectorAll(sel);
els.forEach(function(e){var hs=[].filter.call(e.parentNode.children,function(x){return x.matches(sel)});e.style.setProperty('--d',Math.min(hs.indexOf(e),5)*0.08+'s');e.classList.add('r')});
var ob=('IntersectionObserver' in window)?new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('vis');ob.unobserve(en.target)}})},{rootMargin:'0px 0px -8% 0px'}):null;
document.querySelectorAll('.r,.chat').forEach(function(e){ob?ob.observe(e):e.classList.add('vis')});
// contador
document.querySelectorAll('[data-cuenta]').forEach(function(e){var n=+e.dataset.cuenta;if(quieto){e.textContent=n;return}var t0=null;function p(t){t0=t0||t;var k=Math.min((t-t0)/1600,1);e.textContent=Math.round(n*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(p)}setTimeout(function(){requestAnimationFrame(p)},600)});
// manifiesto palabra por palabra
document.querySelectorAll('.manif p.grande').forEach(function(p){
var ws=p.textContent.trim().split(/\s+/);p.innerHTML=ws.map(function(w){return '<span class="p">'+w+'</span>'}).join(' ');
var sp=p.querySelectorAll('.p');
function f(){var r=p.getBoundingClientRect(),h=innerHeight;var k=(h*0.85-r.top)/(r.height+h*0.35);k=Math.max(0,Math.min(1,k));var on=Math.round(k*sp.length);sp.forEach(function(s,i){s.classList.toggle('on',quieto||i<on)})}
addEventListener('scroll',f,{passive:true});f()});
if(quieto)return;
// luz que sigue al cursor
document.querySelectorAll('.hero').forEach(function(h){var l=h.querySelector('.luz');if(!l)return;h.addEventListener('pointermove',function(e){var r=h.getBoundingClientRect();l.style.setProperty('--x',(e.clientX-r.left)+'px');l.style.setProperty('--y',(e.clientY-r.top)+'px')})});
// paralaje suave
var px=document.querySelectorAll('[data-px]');
function par(){px.forEach(function(e){var r=e.parentNode.getBoundingClientRect();var c=r.top+r.height/2-innerHeight/2;e.style.transform='translateY('+(c*-parseFloat(e.dataset.px))+'px)'})}
if(px.length){addEventListener('scroll',par,{passive:true});par()}
})();
// mini diagnóstico de la portada
(function(){
var c=document.querySelector('.mini-diag');if(!c)return;
var r={},res=c.querySelector('.md-res'),n=c.querySelectorAll('.md-preg li').length;
var T=[
['Hoy mides actividad, no conducta.','Es lo más común, y tiene arreglo. Empieza por un grupo pequeño de médicos y compáralo con uno parecido. El diagnóstico completo te dice por dónde.'],
['Tienes piezas, falta conectarlas.','Hay buenas bases, pero todavía no puedes contar la historia completa en la junta. El diagnóstico completo te muestra el hueco más caro.'],
['Vas por buen camino.','Te falta un punto para medir de punta a punta. Vale la pena ver cuál es antes del brand plan.'],
['Mides lo que importa.','El siguiente paso es escalar lo que funciona y dejar de pagar lo que no. Revisémoslo por área en el diagnóstico completo.']];
c.querySelectorAll('.md-btn').forEach(function(g){var li=g.closest('li');g.querySelectorAll('button').forEach(function(b){b.addEventListener('click',function(){g.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',x===b)});r[li.dataset.i]=+b.dataset.v;
if(Object.keys(r).length===n){var s=0;for(var k in r)s+=r[k];res.querySelector('.md-tit').textContent=T[s][0];res.querySelector('.md-txt').textContent=T[s][1];res.hidden=false;res.classList.remove('nuevo');void res.offsetWidth;res.classList.add('nuevo')}})})});
})();
(function(){var b=document.querySelector('.cta-movil');if(!b)return;function f(){b.classList.toggle('ver',scrollY>560)}addEventListener('scroll',f,{passive:true});f()})();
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
