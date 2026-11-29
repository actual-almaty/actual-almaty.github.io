/* ACTUAL: новогоднее оформление (1 декабря – 10 января по Алматы): снег и гирлянда. Подключается одной строкой на любой странице. */
(function(){
  var d=new Date(Date.now()+5*3600e3), m=d.getUTCMonth()+1, dd=d.getUTCDate();
  if(!(m===12||(m===1&&dd<=10))) return;
  if(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var css=".ny-garl{position:fixed;left:0;right:0;top:0;height:9px;z-index:9998;pointer-events:none;background:radial-gradient(circle,#e8c46b 3px,transparent 3.5px) 0 0/24px 9px,radial-gradient(circle,#d9534f 3px,transparent 3.5px) 8px 0/24px 9px,radial-gradient(circle,#4caf7a 3px,transparent 3.5px) 16px 0/24px 9px;animation:nyg 1.6s steps(2) infinite}"
   +"@keyframes nyg{50%{filter:brightness(1.7) saturate(1.4)}}"
   +".ny-snow{position:fixed;inset:0;z-index:9997;pointer-events:none;background-image:radial-gradient(2px 2px at 20px 30px,#fff,transparent),radial-gradient(3px 3px at 120px 80px,#fff,transparent),radial-gradient(1.5px 1.5px at 220px 150px,#fff,transparent),radial-gradient(2.5px 2.5px at 300px 40px,#fff,transparent),radial-gradient(2px 2px at 60px 200px,#fff,transparent);background-size:340px 240px;opacity:.85;filter:drop-shadow(0 0 1.5px rgba(110,130,160,.8));animation:nys 14s linear infinite}"
   +"@keyframes nys{to{background-position:60px 240px,-40px 240px,30px 240px,-20px 240px,50px 240px}}";
  function go(){ var s=document.createElement("style"); s.textContent=css; document.head.appendChild(s);
    var g=document.createElement("div"); g.className="ny-garl"; var n=document.createElement("div"); n.className="ny-snow"; document.body.appendChild(n); document.body.appendChild(g); }
  if(document.body) go(); else document.addEventListener("DOMContentLoaded", go);
})();
