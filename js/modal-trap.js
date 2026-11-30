window._modalTrap=(function(){
  var SEL='a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  var stack=[];
  function open(ov,focusEl){
    var prev=document.activeElement;
    stack.push({ov:ov,prev:prev});
    document.querySelectorAll('body > :not([aria-hidden])').forEach(function(el){
      if(el!==ov&&el.tagName!=='SCRIPT'&&el.tagName!=='LINK'&&el.tagName!=='STYLE'){el.setAttribute('data-inert','');el.setAttribute('aria-hidden','true');el.setAttribute('inert','');}
    });
    ov.hidden=false;
    var target=focusEl||ov.querySelector(SEL);
    if(target)target.focus();
    ov._trapHandler=function(e){
      if(e.key!=='Tab')return;
      var nodes=Array.prototype.slice.call(ov.querySelectorAll(SEL)).filter(function(n){return n.offsetParent!==null;});
      if(!nodes.length)return;
      var first=nodes[0],last=nodes[nodes.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    };
    document.addEventListener('keydown',ov._trapHandler);
  }
  function close(ov){
    document.removeEventListener('keydown',ov._trapHandler);
    ov.hidden=true;
    document.querySelectorAll('[data-inert]').forEach(function(el){el.removeAttribute('data-inert');el.removeAttribute('aria-hidden');el.removeAttribute('inert');});
    var entry=stack.pop();
    if(entry&&entry.prev&&entry.prev.focus)entry.prev.focus();
  }
  return{open:open,close:close};
})();
