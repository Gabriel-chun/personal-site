/* 子頁共用：在繪製前套用讀者設定（與首頁 <head> 內聯那段相同），避免閃爍 */
(function(){var d=document.documentElement,s={};try{s=JSON.parse(localStorage.getItem('trace-prefs')||'{}')}catch(e){}
var dark=s.theme?s.theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches;
d.dataset.theme=dark?'dark':'light'; if(s.lang==='en')d.lang='en'; if(s.size)d.dataset.size=s.size;
var reduce=s.motion?s.motion==='off':matchMedia('(prefers-reduced-motion: reduce)').matches;
d.classList.add('js'); if(!reduce)d.classList.add('motion');})();
