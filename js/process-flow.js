(function(){
  var ov=document.getElementById('proc-ov'); if(!ov) return;
  var body=document.getElementById('proc-body'), bar=document.getElementById('proc-stepbar'), roleBox=document.getElementById('proc-role');
  var STEPS=['Chat','Acuerdo','Contrato','Firma','Pago'];
  var fmt=function(n){return '$'+Math.round(n).toLocaleString('es-CL');};
  var S={role:'inquilino',step:0,agreed:600000,signMe:false,signOther:false};
  function close(){window._modalTrap.close(ov);document.removeEventListener('keydown',onKey);}
  function onKey(e){if(e.key==='Escape')close();}
  document.getElementById('proc-x').addEventListener('click',close);
  ov.addEventListener('click',function(e){if(e.target===ov)close();});
  window.openProceso=function(role){S={role:role||'inquilino',step:0,agreed:600000,signMe:false,signOther:false};window._modalTrap.open(ov, document.getElementById('proc-x'));document.addEventListener('keydown',onKey);draw();};
  var de=document.getElementById('demo-proceso'); if(de)de.addEventListener('click',function(){window.openProceso('inquilino');});

  function go(n){S.step=n;S.signMe=false;S.signOther=false;draw();}
  function roleBar(){
    roleBox.innerHTML='<button type="button" aria-pressed="'+(S.role==='inquilino')+'">Ver como inquilino</button><button type="button" aria-pressed="'+(S.role==='dueño')+'">Ver como dueño</button>';
    roleBox.children[0].onclick=function(){window.openProceso('inquilino');};
    roleBox.children[1].onclick=function(){window.openProceso('dueño');};
  }
  function stepBar(){
    bar.innerHTML=STEPS.map(function(t,i){var c=i<S.step?'done':(i===S.step?'active':'');return '<li class="'+c+'"'+(i<S.step?' tabindex="0" role="button" aria-label="Volver a '+t+'" data-step="'+i+'"':'')+'>'+t+'</li>';}).join('');
    bar.querySelectorAll('[data-step]').forEach(function(li){li.onclick=function(){go(Number(li.dataset.step));};li.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();go(Number(li.dataset.step));}};});
  }
  function draw(){
    roleBar();stepBar();[chat,acuerdo,contrato,firma,pago][S.step]();
    if(S.step>0){
      var bk=document.createElement('button');bk.type='button';bk.className='proc-back';bk.textContent='← '+STEPS[S.step-1];
      bk.onclick=function(){go(S.step-1);};
      body.insertBefore(bk,body.firstChild);
    }
  }

  function chat(){
    var inq=S.role==='inquilino';
    var other=inq?'Valentina (dueña)':'Laura (inquilina)';
    var msgs=inq?[['other','¡Hola! Vi tu interés en el depto de Providencia 🙂'],['me','Hola, ¿sigue disponible desde el 1 de octubre?'],['other','Sí, disponible. La renta publicada es $600.000.']]
                :[['other','¡Hola! Me interesa tu depto en Providencia.'],['me','¡Hola! Sí, disponible desde el 1 de octubre 🙂'],['other','Genial. ¿La renta es $600.000?'],['me','Exacto, $600.000.']];
    body.innerHTML='<p class="chat-who">Chat con '+other+'</p><div class="chat">'+msgs.map(function(m){return '<div class="bubble '+m[0]+'">'+m[1]+'</div>';}).join('')+'</div>'
      +'<p class="proc-note">Así conversan las partes dentro de Lofti, una vez que ambas identidades estén verificadas (en desarrollo). Cuando quieran avanzar, proponen las condiciones del arriendo.</p>'
      +'<div class="proc-actions"><button type="button" class="btn btn-brand btn-lg" id="p-next" style="width:100%">Proponer condiciones del arriendo</button></div>';
    document.getElementById('p-next').onclick=function(){go(1);};
  }

  function acuerdo(){
    var inq=S.role==='inquilino';
    body.innerHTML='<p class="proc-note">Cada oferta y contraoferta queda registrada. Cuando ambas partes aceptan, Lofti genera el contrato.</p>'
      +'<div class="nego-row"><span>'+(inq?'Oferta de la dueña':'Tu oferta (dueño)')+'</span><b>'+fmt(600000)+'</b></div>'
      +'<div class="proc-actions" id="p-acts"></div>';
    var acts=document.getElementById('p-acts');
    if(inq){
      acts.innerHTML='<button type="button" class="btn btn-ghost-nav" id="p-counter">Contraofertar '+fmt(570000)+'</button><button type="button" class="btn btn-brand" id="p-accept">Aceptar '+fmt(600000)+'</button>';
      document.getElementById('p-accept').onclick=function(){S.agreed=600000;go(2);};
      document.getElementById('p-counter').onclick=function(){
        acts.insertAdjacentHTML('beforebegin','<div class="nego-row"><span>Tu contraoferta</span><b>'+fmt(570000)+'</b></div><div class="nego-row agreed"><span>La dueña acepta en</span><b>'+fmt(580000)+'</b></div>');
        acts.innerHTML='<button type="button" class="btn btn-brand btn-lg" id="p-accept2" style="width:100%">Aceptar '+fmt(580000)+' y generar contrato</button>';
        document.getElementById('p-accept2').onclick=function(){S.agreed=580000;go(2);};
      };
    } else {
      acts.insertAdjacentHTML('beforebegin','<div class="nego-row"><span>Contraoferta del inquilino</span><b>'+fmt(570000)+'</b></div>');
      acts.innerHTML='<button type="button" class="btn btn-ghost-nav" id="p-propose">Proponer '+fmt(580000)+'</button><button type="button" class="btn btn-brand" id="p-accept">Aceptar '+fmt(570000)+'</button>';
      document.getElementById('p-accept').onclick=function(){S.agreed=570000;go(2);};
      document.getElementById('p-propose').onclick=function(){
        acts.insertAdjacentHTML('beforebegin','<div class="nego-row"><span>Tu propuesta</span><b>'+fmt(580000)+'</b></div><div class="nego-row agreed"><span>El inquilino acepta</span><b>'+fmt(580000)+'</b></div>');
        acts.innerHTML='<button type="button" class="btn btn-brand btn-lg" id="p-accept2" style="width:100%">Generar contrato</button>';
        document.getElementById('p-accept2').onclick=function(){S.agreed=580000;go(2);};
      };
    }
  }

  function contrato(){
    body.innerHTML='<div class="proc-contract"><h4>CONTRATO DE ARRIENDO</h4>'
      +'<p><b>Primero.</b> Se da en arriendo el departamento en Providencia, para uso habitacional.</p>'
      +'<p><b>Renta.</b> <mark>'+fmt(S.agreed)+'</mark> mensual, pagadera por mes anticipado dentro de los primeros 5 días.</p>'
      +'<p><b>Plazo.</b> 12 meses, renovable automáticamente.</p>'
      +'<p><b>Garantía.</b> <mark>'+fmt(S.agreed)+'</mark> (un mes), acordada entre las partes según contrato.</p>'
      +'<p><b>Firma.</b> Firma electrónica simple (Ley 19.799) — proveedor pendiente de integración.</p></div>'
      +'<div class="proc-actions"><button type="button" class="btn btn-brand btn-lg" id="p-next" style="width:100%">Revisar y firmar</button></div>';
    document.getElementById('p-next').onclick=function(){go(3);};
  }

  function firma(){
    var inq=S.role==='inquilino';
    var youLabel=inq?'Tú (inquilino)':'Tú (dueño)';
    var otherLabel=inq?'Valentina (dueña)':'Laura (inquilina)';
    function card(lbl,signed){return '<div class="sign-card'+(signed?' signed':'')+'"><b>'+lbl+'</b><span class="st">'+(signed?'✓ Firmado':'Pendiente')+'</span></div>';}
    function paint(){
      body.innerHTML='<p class="proc-note">Ambas partes firman con <b>firma simple</b>. Cuando firman las dos, el contrato queda activo.</p>'
        +'<div class="sign-row">'+card(youLabel,S.signMe)+card(otherLabel,S.signOther)+'</div>'
        +'<div class="proc-actions" id="p-acts"></div>';
      var acts=document.getElementById('p-acts');
      if(!S.signMe){acts.innerHTML='<button type="button" class="btn btn-brand btn-lg" id="p-sign" style="width:100%">Firmar con firma simple</button>';document.getElementById('p-sign').onclick=function(){S.signMe=true;paint();};}
      else if(!S.signOther){acts.innerHTML='<p class="proc-note" style="margin:0">Esperando la firma de la otra parte…</p><button type="button" class="btn btn-ghost btn-lg" id="p-sim-sign" style="width:100%;margin-top:8px">Simular firma de la otra parte (demo)</button>';document.getElementById('p-sim-sign').onclick=function(){S.signOther=true;paint();};}
      else{acts.innerHTML='<div class="proc-done"><div class="big">✓</div><b style="font:600 16px var(--sans);color:var(--ink)">¡Contrato activo!</b></div><button type="button" class="btn btn-brand btn-lg" id="p-next" style="width:100%">Ir al primer pago</button>';document.getElementById('p-next').onclick=function(){go(4);};}
    }
    paint();
  }

  function pago(){
    var inq=S.role==='inquilino';
    var cargo=10000;
    function done(msg){
      body.innerHTML='<div class="proc-done"><div class="big">✓</div><b style="font:600 17px var(--sans);color:var(--ink)">Proceso completo</b><p style="font:400 14px/1.5 var(--sans);color:var(--muted);margin:10px 0 0">'+msg+'</p></div>'
        +'<p class="proc-note">En la app real, todo esto queda guardado en «Mi arriendo»: contrato, pagos y comprobantes, para ambas partes.</p>'
        +'<button type="button" class="btn btn-ghost btn-lg" id="p-close" style="width:100%">Cerrar</button>';
      S.step=4;stepBar();document.getElementById('p-close').onclick=close;
    }
    if(inq){
      body.innerHTML='<div style="margin-bottom:14px">'
        +'<div class="pay2-row"><span>Renta (primer mes)</span><b class="mono">'+fmt(S.agreed)+'</b></div>'
        +'<div class="pay2-row sub"><span>Cargo Lofti ($10.000)</span><span>'+fmt(cargo)+'</span></div>'
        +'<div class="pay2-row sub"><span>Garantía (acordada entre partes)</span><span>'+fmt(S.agreed)+'</span></div>'
        +'<div class="pay2-row total"><span>Total a pagar</span><b>'+fmt(S.agreed+cargo+S.agreed)+'</b></div></div>'
        +'<div class="proc-actions" id="p-acts"><button type="button" class="btn btn-brand btn-lg" id="p-pay" style="width:100%">Pagar con Venti</button></div>';
      document.getElementById('p-pay').onclick=function(){document.getElementById('p-acts').innerHTML='<p class="proc-note" style="margin:0">Simulando pago con Venti…</p>';setTimeout(function(){done('Pago simulado. Integración con Venti pendiente de configuración. Este es un entorno de demostración.');},1200);};
    } else {
      body.innerHTML='<p class="proc-note">El inquilino paga el primer mes dentro de Lofti. Venti procesa y te abona a tu cuenta.</p>'
        +'<div style="margin-bottom:14px"><div class="pay2-row"><span>Renta</span><b class="mono">'+fmt(S.agreed)+'</b></div>'
        +'<div class="pay2-row sub"><span>Cargo Lofti ($10.000) (dueño)</span><span>−'+fmt(cargo)+'</span></div>'
        +'<div class="pay2-row total"><span>Abono a tu cuenta</span><b>'+fmt(S.agreed-cargo)+'</b></div></div>'
        +'<div class="proc-actions" id="p-acts"><button type="button" class="btn btn-brand btn-lg" id="p-pay" style="width:100%">Simular recepción del pago</button></div>';
      document.getElementById('p-pay').onclick=function(){document.getElementById('p-acts').innerHTML='<p class="proc-note" style="margin:0">Procesando…</p>';setTimeout(function(){done('Integración con Venti pendiente de configuración. Este es un entorno de demostración.');},900);};
    }
  }
})();
