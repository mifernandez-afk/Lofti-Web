(function(){
  var ov=document.getElementById('prop-ov'), body=document.getElementById('prop-body');
  if(!ov) return;
  var fmt=function(n){return '$'+Math.round(n).toLocaleString('es-CL');};
  function close(){window._modalTrap.close(ov);body.innerHTML='';document.removeEventListener('keydown',onKey);}
  function onKey(e){if(e.key==='Escape')close();}
  document.getElementById('prop-x').addEventListener('click',close);
  ov.addEventListener('click',function(e){if(e.target===ov)close();});
  var esc=window._esc;
  window.openProp=function(d){
    var img=(window.LOFTI_IMG&&window.LOFTI_IMG(d))||'';
    body.innerHTML=
      '<div class="prop-photo">'+(img?('<img src="'+img+'" alt="'+esc(d.titulo)+'">'):'')+'</div>'
      +'<div class="prop-info">'
      +'<span class="kyc-demo">Ejemplo</span>'
      +'<h3 id="prop-h">'+esc(d.titulo)+'</h3>'
      +'<p class="prop-meta">'+esc(d.comuna)+' · '+esc(d.m2)+' m² · '+esc(d.bano)+' · '+d.piezas+(d.piezas>1?' piezas':' pieza')+'</p>'
      +'<div class="prop-price"><b>'+fmt(d.precio)+'</b> /mes<br><span>Total con Lofti: '+fmt(d.precio+10000)+'/mes</span></div>'
      +'<p class="prop-note">Puedes mirar la propiedad sin registrarte. Para agendar una visita o hablar con el dueño, será necesario verificar tu identidad (en desarrollo).</p>'
      +'<div class="prop-actions"><button type="button" class="btn btn-ghost-nav" id="prop-visit">Agendar visita</button><button type="button" class="btn btn-brand" id="prop-contact">Contactar al dueño</button></div>'
      +'<p class="prop-visit-done" id="prop-visit-done" hidden>Listo (ejemplo): te contactaríamos para coordinar la visita.</p>'
      +'</div>';
    window._modalTrap.open(ov, document.getElementById('prop-x'));document.addEventListener('keydown',onKey);
    document.getElementById('prop-visit').addEventListener('click',function(){document.getElementById('prop-visit-done').hidden=false;});
    document.getElementById('prop-contact').addEventListener('click',function(){close();if(window.openKYC)window.openKYC(d);});
  };
})();
