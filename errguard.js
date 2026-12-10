/* ACTUAL: перехват ошибок — кнопка «Обновить» и отчёт для Claude */
(function(){
  var API="https://script.google.com/macros/s/AKfycbyQyJ7kTF21MbcRgo2IaqUFneBRqY0Ahm85K0fr15mbWcWmE0iU91ZDpij6XCcR1WGfsA/exec";
  var APP=/\/boss\//.test(location.pathname)?"boss":/\/team\//.test(location.pathname)?"team":"site";
  var sent={}, n=0, shown=false;
  function tok(){ try{ if(window.S&&S.token) return S.token; var t=localStorage.getItem(APP==="boss"?"boss_tok":"at_tok")||localStorage.getItem("at_tok")||localStorage.getItem("boss_tok"); return t?JSON.parse(t):null; }catch(e){ return null; } }
  function ver(){ var m=document.documentElement.innerHTML.match(/var V="(\d+)"/); return m?m[1]:""; }
  function report(msg, stack){
    msg=String(msg||"Ошибка"); if(/ResizeObserver|Script error\.?$|chrome-extension|Load failed|NetworkError|Failed to fetch/i.test(msg+" "+(stack||""))) return;
    var k=msg.slice(0,120); if(sent[k]||n>=5) return; sent[k]=1; n++;
    var t=tok(); if(t){ try{ fetch(API,{method:"POST",body:JSON.stringify({t:t,a:"errLog",p:{app:APP,view:(window.S&&(S.view||S.tab))||location.hash,v:ver(),msg:msg,stack:String(stack||"").slice(0,1500),ua:navigator.userAgent}})}).catch(function(){}); }catch(e){} }
    banner();
  }
  function refresh(){
    try{ Object.keys(sessionStorage).forEach(function(k){ if(/^upd_/.test(k)) sessionStorage.removeItem(k); }); }catch(e){}
    try{ if(window.caches&&caches.keys) caches.keys().then(function(ks){ ks.forEach(function(k){ caches.delete(k); }); }); }catch(e){}
    setTimeout(function(){ location.replace(location.pathname+"?r="+Date.now()+location.hash); }, 150);
  }
  function banner(){
    if(shown||!document.body) return; shown=true;
    var b=document.createElement("div");
    b.style.cssText="position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 76px);z-index:99999;background:#141414;color:#fff;border-radius:16px;padding:14px 16px;display:flex;gap:12px;align-items:center;box-shadow:0 10px 30px rgba(0,0,0,.25);font:14px/1.4 -apple-system,system-ui,sans-serif;max-width:560px;margin:0 auto";
    b.innerHTML='<div style="flex:1">Что-то не загрузилось. Ошибка уже отправлена Claude на исправление.</div><button style="border:0;border-radius:12px;padding:10px 16px;background:#C9A86A;color:#141414;font-weight:700;font-size:14px">Обновить</button><button aria-label="Закрыть" style="border:0;background:none;color:#aaa;font-size:20px;padding:4px">×</button>';
    b.querySelectorAll("button")[0].onclick=refresh; b.querySelectorAll("button")[1].onclick=function(){ b.remove(); shown=false; };
    document.body.appendChild(b);
  }
  window.addEventListener("error",function(e){ if(e&&e.target&&e.target!==window&&(e.target.src||e.target.href)) return; report(e.message, e.error&&e.error.stack); });
  window.addEventListener("unhandledrejection",function(e){ var r=e&&e.reason; report(r&&r.message||r, r&&r.stack); });
  window.ACTUAL_ERR={report:report, refresh:refresh, banner:banner};
})();
