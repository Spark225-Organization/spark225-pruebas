(function(){
var top=document.querySelector('.top'),m=document.querySelector('.menu');
if(m){m.addEventListener('click',function(){var a=top.classList.toggle('abierto');m.setAttribute('aria-expanded',a);m.textContent=a?'Cerrar':'Menú'})}
document.querySelectorAll('[data-copiar]').forEach(function(b){b.addEventListener('click',function(){var t=document.getElementById(b.dataset.copiar).innerText;navigator.clipboard.writeText(t).then(function(){var o=b.textContent;b.textContent='Copiado';setTimeout(function(){b.textContent=o},1800)})})});
document.querySelectorAll('form[data-mailto]').forEach(function(f){f.addEventListener('submit',function(e){e.preventDefault();var l=[];f.querySelectorAll('input,select,textarea').forEach(function(i){if(i.value){var lab=f.querySelector('label[for="'+i.id+'"]');l.push((lab?lab.textContent:i.name)+': '+i.value)}});location.href='mailto:contacto@spark225.com?subject='+encodeURIComponent(f.dataset.mailto)+'&body='+encodeURIComponent(l.join('\n'))})});
var fb=document.querySelectorAll('.filtros button');
fb.forEach(function(b){b.addEventListener('click',function(){fb.forEach(function(x){x.setAttribute('aria-pressed',x===b)});var c=b.dataset.cat;document.querySelectorAll('[data-cat-nota]').forEach(function(n){n.hidden=!(c==='todos'||n.dataset.catNota===c)})})});
document.querySelectorAll('[role=tablist]').forEach(function(tl){var ts=tl.querySelectorAll('[role=tab]');ts.forEach(function(t){t.addEventListener('click',function(){ts.forEach(function(x){var on=x===t;x.setAttribute('aria-selected',on);document.getElementById(x.getAttribute('aria-controls')).hidden=!on});history.replaceState(null,'','#'+t.id.replace('tab-',''))})});var h=location.hash.slice(1);var d=h&&document.getElementById('tab-'+h);if(d)d.click()});
})();
