"use strict";
/* 白皮書技術層（自創實作）：雙觸發同步/漂移補償/逆濾波/可變平滑/波節保護/動態目標 */
const TRIG=0.5,GAP=0.25;
function trigTone(sr){const n=Math.floor(sr*TRIG),x=new Float32Array(n);
for(let i=0;i<n;i++){const fade=Math.min(1,i/(sr*0.02),(n-i)/(sr*0.02));x[i]=0.35*fade*Math.sin(2*Math.PI*1000*i/sr)}return x}
function makeTrigSweep(sr,dur){const t=trigTone(sr),g=Math.floor(sr*GAP),sw=makeSweep(sr,dur);
const all=new Float32Array(t.length+g+sw.length+g+t.length);
all.set(t,0);all.set(sw,t.length+g);all.set(t,t.length+g+sw.length+g);
return{signal:all,sweep:sw,trig:t,sweepStart:t.length+g,trigInterval:t.length+g+sw.length+g}}
function fftCorr(a,b){const n=nextPow2(a.length+b.length),Ar=new Float64Array(n),Ai=new Float64Array(n),Br=new Float64Array(n),Bi=new Float64Array(n);
Ar.set(a);for(let i=0;i<b.length;i++)Br[i]=b[b.length-1-i];fft(Ar,Ai,false);fft(Br,Bi,false);
for(let i=0;i<n;i++){const r=Ar[i]*Br[i]-Ai[i]*Bi[i],im=Ar[i]*Bi[i]+Ai[i]*Br[i];Ar[i]=r;Ai[i]=im}
fft(Ar,Ai,true);return Ar} // index k => offset k-(b.length-1)
function down6(x){const n=Math.floor(x.length/6),o=new Float32Array(n);
for(let i=0;i<n;i++){let s=0;for(let j=0;j<6;j++)s+=x[i*6+j];o[i]=s/6}return o}
function argmaxRange(a,lo,hi){let bi=lo,bv=-Infinity;for(let i=Math.max(0,lo);i<=Math.min(a.length-1,hi);i++)if(a[i]>bv){bv=a[i];bi=i}return bi}
function finePeak(rec,trig,approx){let best=approx,bv=-Infinity;
for(let off=approx-72;off<=approx+72;off++){if(off<0||off+trig.length>rec.length)continue;let s=0;
for(let i=0;i<trig.length;i++)s+=rec[off+i]*trig[i];
if(s>bv){bv=s;best=off}}return best}
function locateTriggers(rec,trig,expectedInterval){
const rd=down6(rec),td=down6(trig),corr=fftCorr(rd,td),off=td.length-1;
const intDs=Math.round(expectedInterval/6),win=Math.round(48000*0.6/6);
const p1=argmaxRange(corr,off,off+rd.length)-off;
// 全域峰可能是起始或結束觸發，兩種解讀都試，取雙峰總分高者
const endA=argmaxRange(corr,off+p1+intDs-win,off+p1+intDs+win)-off;
const startB=argmaxRange(corr,off+p1-intDs-win,off+p1-intDs+win)-off;
const scoreA=corr[off+p1]+corr[off+endA],scoreB=corr[off+startB]+corr[off+p1];
const startDs=scoreA>=scoreB?p1:startB,endDs=scoreA>=scoreB?endA:p1;
const start=finePeak(rec,trig,startDs*6),end=finePeak(rec,trig,endDs*6);
return{start,end,interval:end-start}}
function driftGrade(ppm){const a=Math.abs(ppm);
return a<100?"優秀":a<300?"良好（已自動重採樣補償）":a<=500?"警告（可接受，建議檢查設備）":"不合格（拒絕量測）"}
function resampleSinc(x,ratio){ // ratio=輸出/輸入長度比，windowed-sinc
const n=Math.floor(x.length*ratio),o=new Float32Array(n),R=16;
for(let i=0;i<n;i++){const pos=i/ratio,base=Math.floor(pos);let s=0,w=0;
for(let k=base-R;k<=base+R;k++){if(k<0||k>=x.length)continue;const d=pos-k;
const sinc=d===0?1:Math.sin(Math.PI*d)/(Math.PI*d);
const win=0.5+0.5*Math.cos(Math.PI*d/R);s+=x[k]*sinc*win;w+=sinc*win}
o[i]=w?s/w:0}return o}
function invFilter(sweep,sr,dur){const L=dur/Math.log(20000/20),n=sweep.length,o=new Float32Array(n);
for(let i=0;i<n;i++)o[i]=sweep[n-1-i]*Math.exp(-(i/sr)/L);return o}
function deconvolveInv(rec,sweep,sr,dur){const inv=invFilter(sweep,sr,dur);
const n=nextPow2(rec.length+inv.length),Rr=new Float64Array(n),Ri=new Float64Array(n),Ir=new Float64Array(n),Ii=new Float64Array(n);
Rr.set(rec);Ir.set(inv);fft(Rr,Ri,false);fft(Ir,Ii,false);
for(let i=0;i<n;i++){const r=Rr[i]*Ir[i]-Ri[i]*Ii[i],im=Rr[i]*Ii[i]+Ri[i]*Ir[i];Rr[i]=r;Ri[i]=im}
fft(Rr,Ri,true);return Rr} // IR 起點約在 sweep.length 處
function extractIR(rec,sr,dur){
const{signal,sweep,trig,sweepStart,trigInterval}=makeTrigSweep(sr,dur);
const{start,end,interval}=locateTriggers(rec,trig,trigInterval);
const drift=interval/trigInterval,ppm=(drift-1)*1e6;
if(Math.abs(ppm)>500)throw new Error(`時鐘漂移 ${ppm.toFixed(0)} ppm 超過 500，量測拒絕。請改有線連接、關藍牙、換裝置重測。`);
let seg=rec.slice(start,end+trig.length);
if(Math.abs(ppm)>=20)seg=resampleSinc(seg,1/drift);
const sweepSeg=seg.slice(sweepStart,sweepStart+sweep.length+Math.floor(sr*2));
const irFull=deconvolveInv(sweepSeg,sweep,sr,dur);
let peak=sweep.length,pv=0;
for(let i=Math.max(0,sweep.length-sr);i<Math.min(irFull.length,sweep.length+sr);i++)
if(Math.abs(irFull[i])>pv){pv=Math.abs(irFull[i]);peak=i}
const ir=Float32Array.from(irFull.slice(Math.max(0,peak-10),peak+Math.floor(sr*2)));
// SNR 估計：觸發前噪音 vs 掃頻段 RMS
let noise=0,nn=0;for(let i=0;i<start;i++){noise+=rec[i]*rec[i];nn++}
let sig=0;for(let i=start;i<end;i++)sig+=rec[i]*rec[i];
const snr=10*Math.log10((sig/Math.max(1,end-start))/((noise/Math.max(1,nn))+1e-18));
const q=Math.round(Math.max(0,Math.min(50,(snr-20)*50/30))+Math.max(0,Math.min(50,50-Math.abs(ppm)/10)));
return{ir,ppm,grade:driftGrade(ppm),snr,quality:q}}
/* 可變倍頻程平滑（低頻1/48→高頻1/6）＋對數均勻500點＋Hann窗 */
const _response=response;
response=function(ir,sr){const n=nextPow2(Math.max(Math.min(ir.length,sr*2),65536));
const re=new Float64Array(n),im=new Float64Array(n),m=Math.min(ir.length,Math.floor(sr*2));
for(let i=0;i<m;i++)re[i]=ir[i]*(0.5-0.5*Math.cos(2*Math.PI*i/Math.max(1,m-1))); // Hann
fft(re,im,false);const raw=[];
for(let i=1;i<n/2;i++){const f=i*sr/n;if(f<15||f>22000)continue;
raw.push([f,20*Math.log10(Math.hypot(re[i],im[i])+1e-12)+calAt(f)])}
const refA=raw.filter(p=>p[0]>400&&p[0]<4000);
const ref=refA.reduce((s,p)=>s+p[1],0)/Math.max(1,refA.length);
raw.forEach(p=>p[1]-=ref);
const out=[];let lo=0;
for(let i=0;i<500;i++){const f=20*Math.pow(1000,i/499);
const ow=1/48+(1/6-1/48)*Math.min(f,10000)/10000;
const fl=f*Math.pow(2,-ow/2),fh=f*Math.pow(2,ow/2);
while(lo<raw.length&&raw[lo][0]<fl)lo++;
let s=0,c=0;for(let j=lo;j<raw.length&&raw[j][0]<=fh;j++){s+=raw[j][1];c++}
if(!c){let best=raw[0];for(const p of raw)if(Math.abs(Math.log(p[0]/f))<Math.abs(Math.log(best[0]/f)))best=p;out.push([f,best[1]])}
else out.push([f,s/c])}
return out};
const _smoothPts=smoothPts;
smoothPts=function(pts,frac){return pts.length===500?pts:_smoothPts(pts,frac)};
/* 波節保護：群延遲異常峰（>3×MAD）→ 補償上限+3dB，一般+6dB */
function nodalFreqs(ir,sr){const{re,im,n}=spectrum(ir,sr),gd=[];let pp=null,pf=null;
for(let i=1;i<n/2;i+=2){const f=i*sr/n;if(f<25||f>1000)continue;const ph=Math.atan2(im[i],re[i]);
if(pp!==null){let d=ph-pp;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;
gd.push([f,Math.abs(-d/(2*Math.PI*(f-pf))*1000)])}pp=ph;pf=f}
const vals=gd.map(g=>g[1]).sort((a,b)=>a-b),med=vals[Math.floor(vals.length/2)]||0;
const devs=gd.map(g=>Math.abs(g[1]-med)).sort((a,b)=>a-b),mad=devs[Math.floor(devs.length/2)]||1;
return gd.filter(g=>g[1]-med>3*mad&&g[1]>12).map(g=>g[0])}
let lastNodal=[];
const _eqSuggest=eqSuggest;
eqSuggest=function(pts){const eq=_eqSuggest(pts);
const dips=[];const low=pts.filter(p=>p[0]>=25&&p[0]<=500);
for(let i=2;i<low.length-2;i++){const[f,db]=low[i];
if(db<-4&&db<=low[i-1][1]&&db<=low[i+1][1]){
const nodal=lastNodal.some(nf=>Math.abs(Math.log2(nf/f))<0.15);
const cap=nodal?3:6;
if(dips.length&&f/dips[dips.length-1].f<1.25)continue;
dips.push({f:Math.round(f),q:2,gain:Math.round(Math.min(-db*0.5,cap)*10)/10,
note:nodal?"波節保護：相位抵消谷，補償上限 +3dB（強補傷喇叭）":"凹陷保守補償（上限 +6dB）"})}}
return eq.concat(dips.slice(0,3)).sort((a,b)=>a.f-b.f)};
const _render2=render;
render=function(ir,sr,label){lastNodal=nodalFreqs(ir,sr);_render2(ir,sr,label);
if(lastNodal.length)$("status").textContent+=`\n波節保護啟動：群延遲異常峰約 ${[...new Set(lastNodal.map(f=>Math.round(f/10)*10))].slice(0,6).join("、")} Hz，該處 EQ 補償上限 +3dB。`};
/* 動態目標曲線（Golden Reference 概念自創）：房間增益依體積/RT60 估計 */
const _targetAt=targetAt;
targetAt=function(f){if($("target").value!=="golden")return _targetAt(f);
let vol=56,rt=0.4;const room=($("aiRoom").value||"").split(/[×x,]/).map(Number);
if(room.length===3&&room.every(v=>v>0))vol=room[0]*room[1]*room[2];
if(result&&result.rt)rt=result.rt.filter(r=>r.fc>=250&&r.fc<=4000).reduce((s,r)=>s+r.rt60,0)/5;
const roomGain=Math.max(0,Math.min(7,3+ (56-vol)*0.03 + (rt-0.4)*4)); // 小房間/長殘響低頻增益大
if(f<250)return roomGain*Math.max(0,1-Math.log2(f/20)/Math.log2(250/20));
if(f<2000)return f>1000&&f<3000?1.5:0; // 1-3k 適度抬升
return -Math.log2(f/2000)*1.2}; // 高頻平滑滾降（空氣吸收）
(function(){const t=document.getElementById("target");
if(t&&![...t.options].some(o=>o.value==="golden")){const o=document.createElement("option");
o.value="golden";o.textContent="動態目標（房間增益＋聽感，依體積/RT60）";t.appendChild(o)}})();
/* 量測流程改雙觸發 */
async function recordSecs(secs){const sr=48000,ctx=new(window.AudioContext||window.webkitAudioContext)({sampleRate:sr});
const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
const src=ctx.createMediaStreamSource(stream),rec=new Float32Array(Math.floor(sr*secs));let pos=0;
const proc=ctx.createScriptProcessor(4096,1,1);src.connect(proc);proc.connect(ctx.destination);
proc.onaudioprocess=e=>{const d=e.inputBuffer.getChannelData(0);for(let i=0;i<d.length&&pos<rec.length;i++)rec[pos++]=d[i]};
return{ctx,stream,src,proc,rec,sr,stop:async()=>{proc.disconnect();src.disconnect();stream.getTracks().forEach(t=>t.stop());await ctx.close()}}}
realMeasure=async function(){const dur=+$("dur").value,{signal}=makeTrigSweep(48000,dur);
const R=await recordSecs(dur+3.5);
const buf=R.ctx.createBuffer(1,signal.length,48000);buf.copyToChannel(signal,0);
const play=R.ctx.createBufferSource();play.buffer=buf;play.connect(R.ctx.destination);
$("status").textContent="雙觸發掃頻中（1kHz 觸發音→掃頻→觸發音），請保持安靜…";
await new Promise(r=>setTimeout(r,300));play.start();
await new Promise(r=>setTimeout(r,(dur+3.2)*1000));await R.stop();
const{ir,ppm,grade,snr,quality}=extractIR(R.rec,48000,dur);
window._lastDiag=`時鐘漂移 ${ppm.toFixed(0)} ppm（${grade}）｜SNR 約 ${snr.toFixed(0)} dB｜訊號品質 ${quality}/100${quality<50?"（不可靠，建議重測）":""}`;
return{ir,sr:48000}};
const _aiRun=$("aiRun").onclick;
$("measure").addEventListener("click",()=>setTimeout(()=>{if(window._lastDiag&&$("status").textContent.includes("量測完成"))$("status").textContent+="\n"+window._lastDiag},500));
/* 播放端/接收端改雙觸發 */
if(document.getElementById("dualPlay")){
$("dualPlay").onclick=()=>{const dur=+$("dur").value||10,{signal}=makeTrigSweep(48000,dur);
playBuf(signal);$("dualStatus").textContent=`播放雙觸發掃頻（${dur} 秒掃頻＋頭尾 1kHz 觸發音）…接收端請先按錄音。`};
$("dlWav").onclick=()=>{const dur=+$("dur").value||10,{signal}=makeTrigSweep(48000,dur);
dlBlob("校準音訊-雙觸發掃頻.wav",wavBlob(signal,48000))};
$("dualRec").onclick=async()=>{try{const dur=+$("dur").value||10,secs=dur+5;
$("dualStatus").textContent=`錄音中 ${secs} 秒：請播放端播雙觸發掃頻，全程安靜…`;
const R=await recordSecs(secs);await new Promise(r=>setTimeout(r,secs*1000));await R.stop();
const{ir,ppm,grade,snr,quality}=extractIR(R.rec,48000,dur);
render(ir,48000,"雙裝置接收端量測完成");
$("dualStatus").textContent=`量測完成。時鐘漂移 ${ppm.toFixed(0)} ppm（${grade}）｜SNR 約 ${snr.toFixed(0)} dB｜品質 ${quality}/100。結果在上方圖表。`;
}catch(e){$("dualStatus").textContent="失敗："+e.message}}}
/* 工具集連結指向專業解析/聲學通訊 */
setTimeout(()=>{document.querySelectorAll(".toolsGrid a").forEach(a=>{
const lbl=a.querySelector(".lbl")?.textContent,base=location.pathname.includes("/dashboard/")?"../":"";
if(lbl==="專業解析")a.href=base+"lab.html";
if(lbl==="聲學通訊")a.href=base+"acom.html";
if(lbl==="聲學文件")a.href=base+"guide.html"})},0);
