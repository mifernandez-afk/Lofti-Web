(function(){
  var cards=document.querySelectorAll('#situaciones .path-card');
  if(!cards.length)return;
  function openPath(name,card){
    document.querySelectorAll('#situaciones .path-card').forEach(function(c){c.setAttribute('aria-expanded', c===card?'true':'false');});
    var v=document.getElementById('sub-vivir'), a=document.getElementById('sub-arrendar');
    if(v) v.hidden=name!=='vivir';
    if(a) a.hidden=name!=='arrendar';
    var sub=document.getElementById('sub-'+name);
    if(sub)setTimeout(function(){sub.scrollIntoView({behavior:'smooth',block:'nearest'});},60);
  }
  cards.forEach(function(c){
    c.addEventListener('click',function(){
      var open=c.getAttribute('aria-expanded')==='true';
      if(open){c.setAttribute('aria-expanded','false');var el=document.getElementById('sub-'+c.dataset.path);if(el)el.hidden=true;}
      else openPath(c.dataset.path,c);
    });
  });
})();
