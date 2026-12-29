// 聲島 SoundIsland freemium gating: free basic, pro via offline license code or 14-day trial.
// License format: SI-XXXXXX-XXXXXX-XXXXXX (base36 payload+checksum, offline verify)
(function(){
const SALT='SoundIsland-TW-2026-tsengmo';
function hash(s){let h1=0x811c9dc5,h2=0x01000193;for(let i=0;i<s.length;i++){h1^=s.charCodeAt(i);h1=Math.imul(h1,0x01000193)>>>0;h2=(Math.imul(h2,31)+s.charCodeAt(i))>>>0}return (h1.toString(36).toUpperCase().padStart(6,'0')+h2.toString(36).toUpperCase().padStart(6,'0')).slice(0,12)}
function verify(code){code=(code||'').trim().toUpperCase().replace(/\s/g,'');const m=code.match(/^SI-([A-Z0-9]{6})-([A-Z0-9]{6})-([A-Z0-9]{6})$/);if(!m)return false;const payload=m[1]+m[2];return hash(SALT+payload).slice(0,6)===m[3]}
function isPro(){try{return verify(localStorage.getItem('si_license')||'')}catch(e){return false}}
function trialDaysLeft(){try{const t=+localStorage.getItem('si_trial_start')||0;if(!t)return null;return Math.max(0,14-Math.floor((Date.now()-t)/864e5))}catch(e){return null}}
function unlocked(){return isPro()||(trialDaysLeft()>0)}
window.SILicense={verify,isPro,trialDaysLeft,unlocked,
 startTrial(){if(!localStorage.getItem('si_trial_start'))localStorage.setItem('si_trial_start',Date.now());location.reload()},
 activate(code){if(verify(code)){localStorage.setItem('si_license',code.trim().toUpperCase());location.reload();return true}alert('授權碼不正確');return false}};
const PRO_PAGES=['calibrate.html','lab.html','acom.html','sub.html','delay.html'];
const page=location.pathname.split('/').pop();
function banner(){
 const d=document.createElement('div');
 d.style.cssText='position:sticky;top:0;z-index:999;background:#111;color:#e8c476;padding:8px 14px;font-size:14px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;justify-content:center';
 if(isPro())d.innerHTML='聲島專業版已啟用 ✓';
 else if(trialDaysLeft()>0)d.innerHTML=`專業版試用中，剩 ${trialDaysLeft()} 天 <button onclick="SILicense.activate(prompt('輸入授權碼 SI-XXXXXX-XXXXXX-XXXXXX'))">輸入授權碼</button>`;
 else d.innerHTML=`免費版：基本量測＋基本報告。專業版（AI校準/PEQ匯出/進階工具）EXE NT$1,490／APK NT$590 <button onclick="SILicense.startTrial()">免費試用14天</button> <button onclick="SILicense.activate(prompt('輸入授權碼 SI-XXXXXX-XXXXXX-XXXXXX'))">輸入授權碼</button>`;
 document.body.prepend(d);
 if(PRO_PAGES.includes(page)&&!unlocked()){
  const o=document.createElement('div');
  o.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.82);z-index:1000;display:flex;align-items:center;justify-content:center;color:#fff;text-align:center;padding:24px';
  o.innerHTML=`<div><h2>專業版功能</h2><p>此頁為專業版。免費版可使用基本量測與測量報告。</p><p>EXE NT$1,490（早鳥 NT$990）／APK NT$590</p><button onclick="SILicense.startTrial()">免費試用 14 天</button> <button onclick="SILicense.activate(prompt('輸入授權碼'))">輸入授權碼</button><p><a href="index.html" style="color:#e8c476">回主頁</a></p></div>`;
  document.body.appendChild(o);
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',banner);else banner();
})();
