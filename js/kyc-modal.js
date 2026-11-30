(function(){
  var ov=document.getElementById('kyc-ov'), body=document.getElementById('kyc-body'), sub=document.getElementById('kyc-sub');
  if(!ov||!body) return;
  var STEPS=[
    {k:'id', t:'Identidad', d:'Validamos tu cédula y una selfie (o ClaveÚnica). Confirmamos que eres tú.'},
    {k:'ant', t:'Antecedentes', d:'Revisión de DICOM, deudas y demandas. Solo el resultado se comparte, no tus documentos.'},
    {k:'pre', t:'Precalificación', d:'Comparamos tu ingreso declarado con la renta para mostrarte si cumples el perfil.'}
  ];
  function close(){ window._modalTrap.close(ov); body.innerHTML=''; document.removeEventListener('keydown', onKey); }
  function onKey(e){ if(e.key==='Escape') close(); }
  document.getElementById('kyc-x').addEventListener('click', close);
  ov.addEventListener('click', function(e){ if(e.target===ov) close(); });

  window.openKYC=function(prop){
    var i=0;
    if(sub) sub.textContent='Para hablar con el dueño de "'+(prop&&prop.titulo?prop.titulo:'esta propiedad')+'", Lofti verificará tu identidad. El dueño también pasará por verificación (funcionalidad en desarrollo).';
    window._modalTrap.open(ov, document.getElementById('kyc-x')); document.addEventListener('keydown', onKey);
    renderStep();

    function renderStep(){
      if(i>=STEPS.length){ renderDone(); return; }
      var html='<ol class="kyc-steps">';
      STEPS.forEach(function(st,idx){
        var cls = idx<i?'ok':(idx===i?'active':'');
        var mark = idx<i?'✓':(idx+1);
        html+='<li class="kyc-step '+cls+'"><span class="kyc-dot">'+mark+'</span><div><b>'+st.t+'</b><small>'+st.d+'</small>'+(idx===i?'<div class="kyc-bar"><i id="kyc-fill"></i></div>':'')+'</div></li>';
      });
      html+='</ol>';
      html+='<button type="button" class="btn btn-brand btn-lg" id="kyc-next" style="width:100%">Verificar '+STEPS[i].t.toLowerCase()+'</button>';
      body.innerHTML=html;
      document.getElementById('kyc-next').addEventListener('click', runStep);
    }
    function runStep(){
      var btn=document.getElementById('kyc-next'); btn.disabled=true; btn.textContent='Verificando…';
      var fill=document.getElementById('kyc-fill'); if(fill){ requestAnimationFrame(function(){ fill.style.width='100%'; }); }
      setTimeout(function(){ i++; renderStep(); }, 900);
    }
    function renderDone(){
      body.innerHTML='<div class="kyc-done"><div class="kyc-check">✓</div>'
        +'<b style="font:600 17px var(--sans);color:var(--ink)">Verificado (demo)</b>'
        +'<p style="font:400 14px/1.5 var(--sans);color:var(--muted);margin:8px 0 18px">Simulación de verificación de identidad. En producción, este paso requiere un proveedor KYC habilitado.</p></div>'
        +'<button type="button" class="btn btn-brand btn-lg" id="kyc-to-proc" style="width:100%">Continuar: chatear y acordar</button>'
        +'<button type="button" class="btn btn-ghost" id="kyc-close2" style="width:100%;margin-top:10px">Cerrar</button>';
      document.getElementById('kyc-close2').addEventListener('click', close);
      var toProc=document.getElementById('kyc-to-proc'); if(toProc)toProc.addEventListener('click', function(){ close(); if(window.openProceso) window.openProceso('inquilino'); });
    }
  };
})();
