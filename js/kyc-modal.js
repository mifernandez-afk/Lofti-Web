(function(){
  var ov=document.getElementById('kyc-ov'), body=document.getElementById('kyc-body'), sub=document.getElementById('kyc-sub');
  if(!ov||!body) return;
  var STEPS=[
    {k:'id', t:'Identidad', d:'Validación de cédula y selfie (o ClaveÚnica). Confirma que eres quien dices ser.'},
    {k:'ant', t:'Antecedentes', d:'Revisión de DICOM, deudas y demandas. Solo el resultado se comparte, no tus documentos.'},
    {k:'pre', t:'Precalificación', d:'Comparación de ingreso declarado con la renta para verificar que cumples el perfil.'}
  ];
  function close(){ window._modalTrap.close(ov); body.innerHTML=''; document.removeEventListener('keydown', onKey); }
  function onKey(e){ if(e.key==='Escape') close(); }
  document.getElementById('kyc-x').addEventListener('click', close);
  ov.addEventListener('click', function(e){ if(e.target===ov) close(); });

  /* onContinue: qué hacer cuando la persona sigue sin verificar. Sin él, el
     modal lleva a la negociación, que era su destino original. */
  window.openKYC=function(prop, onContinue){
    if(sub) sub.textContent='Para hablar con el dueño de "'+(prop&&prop.titulo?prop.titulo:'esta propiedad')+'", Lofti verificará tu identidad. El dueño también pasará por verificación.';
    window._modalTrap.open(ov, document.getElementById('kyc-x')); document.addEventListener('keydown', onKey);

    var html='<ol class="kyc-steps">';
    STEPS.forEach(function(st){
      html+='<li class="kyc-step"><span class="kyc-dot kyc-dot--espera"><svg viewBox="0 0 256 256" width="13" height="13" fill="none" stroke="currentColor" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="128" cy="128" r="94"/><path d="M128 72v56h42"/></svg></span><div><b>'+st.t+'</b><small>'+st.d+'</small>'
        +'<span style="display:inline-block;margin-top:6px;padding:2px 8px;border-radius:4px;font:500 12px var(--sans);background:var(--brand-tint);color:var(--warning)">Pendiente de integración</span>'
        +'</div></li>';
    });
    html+='</ol>';
    html+='<div style="background:var(--brand-tint);border-radius:8px;padding:14px 16px;margin:16px 0 0;font:400 13px/1.5 var(--sans);color:var(--ink-2)">'
      +'<strong>Funcionalidad en desarrollo</strong><br>'
      +'La verificación de identidad requiere integración con un proveedor KYC habilitado. '
      +'Este paso estará disponible antes del lanzamiento comercial de Lofti.</div>';
    html+='<button type="button" class="btn btn-brand btn-lg" id="kyc-to-proc" style="width:100%;margin-top:16px">Continuar sin verificar (demo)</button>';
    html+='<button type="button" class="btn btn-ghost" id="kyc-close2" style="width:100%;margin-top:10px">Cerrar</button>';
    body.innerHTML=html;
    document.getElementById('kyc-close2').addEventListener('click', close);
    var toProc=document.getElementById('kyc-to-proc');
    if(toProc)toProc.addEventListener('click', function(){
      close();
      if(typeof onContinue==='function'){ onContinue(); return; }
      window.location.href='/negociacion';
    });
  };
})();
