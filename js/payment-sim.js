(function(){
  var btn=document.getElementById('pay-btn'); if(!btn) return;
  var st=document.getElementById('pay-status'), rc=document.getElementById('pay-receipt');
  var nodes=['pn-inq','pn-lofti','pn-arr'].map(function(id){return document.getElementById(id);});
  btn.addEventListener('click', function(){
    btn.disabled=true; rc.hidden=true;
    nodes.forEach(function(n){ n.classList.remove('on','done'); });
    st.dataset.state='proc'; st.textContent='Procesando pago…';
    var k=0;
    var t=setInterval(function(){
      if(k>0) nodes[k-1].classList.add('done');
      if(k<nodes.length){ nodes[k].classList.add('on'); k++; return; }
      clearInterval(t);
      nodes[2].classList.remove('on'); nodes[2].classList.add('done');
      st.dataset.state='done'; st.textContent='✓ Pago simulado (demo)';
      rc.hidden=false; btn.disabled=false; btn.textContent='Simular otro pago';
    }, 700);
  });
})();
