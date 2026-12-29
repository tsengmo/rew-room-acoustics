"use strict";
const _defaults={mode:"real",micPreset:"umik2",dur:"5",smooth:"6",aiSys:"2.1",aiPos:"3",aiRoom:"5×4×2.8",target:"flat",genType:"sine",genFreq:"1000",genDb:"-20"};
const $=id=>{const el=document.getElementById(id);if(el)return el;const d=document.createElement("div");d.value=_defaults[id]||"";return d};
let cal=[]; // [freq, dB]
let result=null;
function fft(re,im,inverse){const n=re.length;for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
for(let len=2;len<=n;len<<=1){const ang=(inverse?2:-2)*Math.PI/len,wr=Math.cos(ang),wi=Math.sin(ang);
for(let i=0;i<n;i+=len){let cwr=1,cwi=0;for(let k=0;k<len/2;k++){const ur=re[i+k],ui=im[i+k],vr=re[i+k+len/2]*cwr-im[i+k+len/2]*cwi,vi=re[i+k+len/2]*cwi+im[i+k+len/2]*cwr;
re[i+k]=ur+vr;im[i+k]=ui+vi;re[i+k+len/2]=ur-vr;im[i+k+len/2]=ui-vi;const t=cwr*wr-cwi*wi;cwi=cwr*wi+cwi*wr;cwr=t}}}
if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}}
function nextPow2(x){let n=1;while(n<x)n<<=1;return n}
function makeSweep(sr,dur){const n=Math.floor(sr*dur),x=new Float32Array(n),f1=20,f2=20000,T=dur;
for(let i=0;i<n;i++){const t=i/sr;const ph=2*Math.PI*f1*T/Math.log(f2/f1)*(Math.exp(t/T*Math.log(f2/f1))-1);
const fade=Math.min(1,i/(sr*0.05),(n-i)/(sr*0.05));x[i]=0.5*fade*Math.sin(ph)}return x}
function deconvolve(rec,sweep,sr){const n=nextPow2(rec.length+sweep.length);
const Rr=new Float64Array(n),Ri=new Float64Array(n),Sr=new Float64Array(n),Si=new Float64Array(n);
Rr.set(rec);Sr.set(sweep);fft(Rr,Ri,false);fft(Sr,Si,false);
for(let i=0;i<n;i++){const d=Sr[i]*Sr[i]+Si[i]*Si[i]+1e-9;const r=(Rr[i]*Sr[i]+Ri[i]*Si[i])/d,im=(Ri[i]*Sr[i]-Rr[i]*Si[i])/d;Rr[i]=r;Ri[i]=im}
fft(Rr,Ri,true);return Rr}
function simIR(sr){const dur=1.2,n=Math.floor(sr*dur),ir=new Float32Array(n);
const modes=[[42,0.55,0.9],[63,0.8,0.7],[88,0.45,0.55],[125,0.35,0.4],[180,0.25,0.3],[250,0.18,0.22]];
ir[0]=1;for(let i=0;i<n;i++){const t=i/sr;let v=0;
for(const[f,a,rt]of modes)v+=a*Math.exp(-6.91*t/rt)*Math.sin(2*Math.PI*f*t);
v+=(Math.random()*2-1)*0.12*Math.exp(-6.91*t/0.45); // 擴散尾音
ir[i]+=(Math.random()*2-1)*0.25*Math.exp(-t/0.06); // 寬頻早期反射
ir[i]+=v*0.004}
return ir}
function response(ir,sr){const n=nextPow2(Math.max(ir.length,65536));const re=new Float64Array(n),im=new Float64Array(n);
re.set(ir);fft(re,im,false);const pts=[];
for(let i=1;i<n/2;i++){const f=i*sr/n;if(f<15||f>22000)continue;
let db=20*Math.log10(Math.hypot(re[i],im[i])+1e-12);db-=calAt(f);pts.push([f,db])} // 校正檔為麥克風增益響應，依 REW 慣例相減
const ref=pts.filter(p=>p[0]>400&&p[0]<4000).reduce((s,p)=>s+p[1],0)/Math.max(1,pts.filter(p=>p[0]>400&&p[0]<4000).length);
pts.forEach(p=>p[1]-=ref);return pts}
function calAt(f){if(!cal.length)return 0;if(f<=cal[0][0])return cal[0][1];
for(let i=1;i<cal.length;i++)if(f<=cal[i][0]){const[a,da]=cal[i-1],[b,db]=cal[i];return da+(db-da)*Math.log(f/a)/Math.log(b/a)}
return cal[cal.length-1][1]}
function smoothPts(pts,frac){if(!frac)return pts;const out=[],w=Math.pow(2,1/(2*frac));
for(const[f]of pts){let s=0,c=0;for(const[g,d]of pts)if(g>=f/w&&g<=f*w){s+=d;c++}out.push([f,c?s/c:0])}return out}
function drawFR(pts){const c=$("fr"),dpr=devicePixelRatio||1;c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr;
const x=c.getContext("2d");x.scale(dpr,dpr);const W=c.clientWidth,H=c.clientHeight,L=48,R=12,T=14,B=30;
const cs=getComputedStyle(document.documentElement);x.strokeStyle=cs.getPropertyValue("--line");x.fillStyle=cs.getPropertyValue("--muted");x.font="11px sans-serif";
const fx=f=>L+(Math.log10(f/20)/3)*(W-L-R),fy=db=>T+(15-db)/40*(H-T-B);
for(const f of[20,50,100,200,500,1000,2000,5000,10000,20000]){x.beginPath();x.moveTo(fx(f),T);x.lineTo(fx(f),H-B);x.stroke();x.fillText(f>=1000?f/1000+"k":f,fx(f)-8,H-10)}
for(const db of[-20,-10,0,10]){x.beginPath();x.moveTo(L,fy(db));x.lineTo(W-R,fy(db));x.stroke();x.fillText(db+"dB",4,fy(db)+4)}
x.strokeStyle=cs.getPropertyValue("--acc");x.lineWidth=2;x.beginPath();let started=false;
for(const[f,db]of pts){if(f<20||f>20000)continue;const px=fx(f),py=fy(Math.max(-25,Math.min(15,db)));started?x.lineTo(px,py):x.moveTo(px,py);started=true}x.stroke()}
function bandIR(ir,sr,fc){const n=nextPow2(ir.length),re=new Float64Array(n),im=new Float64Array(n);re.set(ir);fft(re,im,false);
const lo=fc/Math.SQRT2,hi=fc*Math.SQRT2;for(let i=0;i<n;i++){const f=i<=n/2?i*sr/n:(n-i)*sr/n;if(f<lo||f>hi){re[i]=0;im[i]=0}}
fft(re,im,true);return re}
function decayTimes(ir,sr){const bands=[63,125,250,500,1000,2000,4000,8000],out=[];
for(const fc of bands){const b=bandIR(ir,sr,fc);const n=Math.min(b.length,Math.floor(sr*1.5));
const e=new Float64Array(n);let sum=0;for(let i=n-1;i>=0;i--){sum+=b[i]*b[i];e[i]=sum}
const db=i=>10*Math.log10(e[i]/(e[0]+1e-18)+1e-12);
const find=target=>{for(let i=0;i<n;i++)if(db(i)<=target)return i/sr;return n/sr};
const t5=find(-5),t25=find(-25),t35=find(-35),t10=find(-10);
out.push({fc,rt60:Math.max(0,(t35-t5)*2),edt:t10*6})}return out}
function drawWaterfall(ir,sr){const c=$("wf"),dpr=devicePixelRatio||1;c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr;
const x=c.getContext("2d");x.scale(dpr,dpr);const W=c.clientWidth,H=c.clientHeight;
const N=4096,hop=Math.floor(sr*0.02),slices=28;let max=-1e9;const grid=[];
for(let s=0;s<slices;s++){const re=new Float64Array(N),im=new Float64Array(N);
for(let i=0;i<N;i++){const v=ir[s*hop+i]||0;re[i]=v*(0.5-0.5*Math.cos(2*Math.PI*i/N))}
fft(re,im,false);const row=[];for(let i=1;i<N/2;i++){const f=i*sr/N;if(f<20||f>5000)continue;
const db=20*Math.log10(Math.hypot(re[i],im[i])+1e-12);row.push([f,db]);if(db>max)max=db}grid.push(row)}
for(let s=slices-1;s>=0;s--){const yBase=H-24-s*(H-50)/slices;x.beginPath();let started=false;
for(const[f,db]of grid[s]){const px=44+(Math.log10(f/20)/Math.log10(250))*(W-60);
const py=yBase-Math.max(0,(db-(max-60))/60)*46;started?x.lineTo(px,py):x.moveTo(px,py);started=true}
x.strokeStyle=`hsl(43 72% ${58-s*1.3}%)`;x.lineWidth=1.4;x.stroke()}
x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--muted");x.font="11px sans-serif";
x.fillText("20Hz",40,H-6);x.fillText("5kHz",W-50,H-6);x.fillText("時間 → 後方衰減",48,16)}
function eqSuggest(pts){const low=pts.filter(p=>p[0]>=25&&p[0]<=300);const peaks=[];
for(let i=2;i<low.length-2;i++){const[f,db]=low[i];
if(db>3&&db>=low[i-1][1]&&db>=low[i+1][1]&&db>=low[i-2][1]&&db>=low[i+2][1]){
if(peaks.length&&f/peaks[peaks.length-1].f<1.25){if(db>peaks[peaks.length-1].db)peaks[peaks.length-1]={f,db}}
else peaks.push({f,db})}}
return peaks.sort((a,b)=>b.db-a.db).slice(0,6).sort((a,b)=>a.f-b.f)
.map(p=>({f:Math.round(p.f),q:p.f<80?4:p.f<160?3:2,gain:-Math.round(Math.min(p.db*0.75,10)*10)/10,note:"駐波峰修正"}))}
function render(ir,sr,label){const raw=response(ir,sr);const pts=smoothPts(raw.filter((_,i)=>i%4===0),+$("smooth").value);
drawFR(pts);const rt=decayTimes(ir,sr);
$("rt").innerHTML=rt.map(r=>`<div class="stat"><span>${r.fc} Hz</span><b>${r.rt60.toFixed(2)} s</b>RT60<br>EDT ${r.edt.toFixed(2)} s</div>`).join("");
drawWaterfall(ir,sr);const eq=eqSuggest(pts);
$("eq").innerHTML=eq.length?eq.map(e=>`<tr><td>${e.f}</td><td>${e.q}</td><td>${e.gain}</td><td>${e.note}</td></tr>`).join(""):'<tr><td colspan="4">未偵測到明顯低頻峰</td></tr>';
result={pts,rt,eq};$("status").textContent=label+"\n量測完成：頻率響應、RT60/EDT、瀑布圖、PEQ 建議已更新。"}
async function realMeasure(){const sr=48000;const ctx=new(window.AudioContext||window.webkitAudioContext)({sampleRate:sr});
const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
const src=ctx.createMediaStreamSource(stream);const dur=+$("dur").value;const sweep=makeSweep(sr,dur);
const recLen=Math.floor(sr*(dur+1.5)),rec=new Float32Array(recLen);let pos=0;
const proc=ctx.createScriptProcessor(4096,1,1);src.connect(proc);proc.connect(ctx.destination);
proc.onaudioprocess=e=>{const d=e.inputBuffer.getChannelData(0);for(let i=0;i<d.length&&pos<recLen;i++)rec[pos++]=d[i]};
const buf=ctx.createBuffer(1,sweep.length,sr);buf.copyToChannel(sweep,0);
const play=ctx.createBufferSource();play.buffer=buf;play.connect(ctx.destination);
$("status").textContent="掃頻播放中，請保持安靜…";await new Promise(r=>setTimeout(r,300));play.start();
await new Promise(r=>setTimeout(r,(dur+1.4)*1000));
proc.disconnect();src.disconnect();stream.getTracks().forEach(t=>t.stop());await ctx.close();
const irFull=deconvolve(rec,sweep,sr);
// 找脈衝峰值對齊，取峰後 1.5 秒
let peak=0,pv=0;for(let i=0;i<irFull.length;i++)if(Math.abs(irFull[i])>pv){pv=Math.abs(irFull[i]);peak=i}
const ir=Float32Array.from(irFull.slice(Math.max(0,peak-10),peak+Math.floor(sr*1.5)));
return{ir,sr}}
$("measure").onclick=async()=>{try{$("measure").disabled=true;
if($("mode").value==="sim"){render(simIR(48000),48000,"模擬房間：42/63/88Hz 駐波峰、RT60 約 0.4–0.9 秒。")}
else{const{ir,sr}=await realMeasure();render(ir,sr,"實機量測（瀏覽器 WebAudio）。精度受音效裝置與系統處理影響。")}
}catch(e){$("status").textContent="量測失敗："+e.message+"\n請確認麥克風權限與輸出裝置。"}
finally{$("measure").disabled=false}};
$("mode").onchange=e=>$("modeBadge").textContent=e.target.value==="sim"?"模擬模式":"實機模式";
$("smooth").onchange=()=>{if(result)drawFR(smoothPts(result.pts,+$("smooth").value))};
function parseCal(text){const pts=[];
for(const raw of text.split(/\r?\n/)){const line=raw.trim();
if(!line||line.startsWith("*")||line.startsWith('"')||line.startsWith("#"))continue;
let m=line.match(/^(-?[\d]+(?:[.,][\d]+)?)[\s;,]+(-?[\d]+(?:[.,][\d]+)?)/);
if(!m)continue;
const f=parseFloat(m[1].replace(",",".")),db=parseFloat(m[2].replace(",","."));
if(isFinite(f)&&isFinite(db)&&f>0)pts.push([f,db])}
pts.sort((a,b)=>a[0]-b[0]);return pts}
const MIC_PRESETS={
umik2:{name:"miniDSP UMIK-2",spec:"USB-C｜1/2 吋全向電容｜32-bit 44.1–192kHz｜最大 125dB SPL（0dB 增益）",
 steps:"耳位架高、朝天花板載入序號 <code>_90deg</code> 校正檔（朝喇叭用 0° 檔）；聲島以 48kHz 量測即可，不必開 192kHz；增益固定後不要中途更改，SPL 由校正檔 Sens Factor 換算。"},
umik1:{name:"miniDSP UMIK-1",spec:"USB（原版 Mini-B／v2 USB-C）｜6mm 全向電容｜24-bit 48kHz（固定）｜20Hz–20kHz ±1dB（校正後）｜最大 133dB SPL",
 steps:"耳位架高、朝天花板載入序號 <code>_90deg</code> 校正檔（朝喇叭用 0° 檔）；取樣率固定 48kHz，與聲島掃頻一致；SPL 由校正檔 Sens Factor 換算。"},
imm6c:{name:"Dayton Audio iMM-6C",spec:"USB-C 直插手機／平板／電腦｜6mm 全向電容｜18Hz–20kHz ±0.5dB（校正後）｜SNR 70dB（A）｜最大 120dB SPL（1% THD @1kHz）｜附 3.5mm 耳機／線路輸出",
 steps:"直插 USB-C，支架撐起、麥頭勿被手機殼或手指遮擋；到 Dayton Audio 官網用機身序號下載校正檔（.txt/.csv）載入；只有一支校正檔，沒有 90° 分檔，量測時保持麥頭朝向一致；可用其 3.5mm 輸出接音響播掃頻，一機完成收發。"},
generic:{name:"手機／一般麥克風",spec:"無序號校正檔｜頻響與絕對聲壓未校正",
 steps:"只適合相對比較（擺位／EQ 前後）；手機麥低頻與降噪會影響結果，精確量測請用 UMIK-1、UMIK-2 或 iMM-6C 並載入校正檔。"}};
function micPreset(){return MIC_PRESETS[$("micPreset").value]||MIC_PRESETS.umik2}
function applyMicPreset(){const p=micPreset(),info=document.getElementById("micInfo");
if(info)info.innerHTML=`<p><b>🎙️ ${p.name}</b><br>${p.spec}<br>${p.steps}</p>`;
try{localStorage.setItem("soundislandMicPreset",$("micPreset").value)}catch(e){}}
(function(){const sel=document.getElementById("micPreset");if(!sel)return;
try{const saved=localStorage.getItem("soundislandMicPreset");if(saved&&MIC_PRESETS[saved])sel.value=saved}catch(e){}
sel.onchange=applyMicPreset;applyMicPreset()})();
$("calFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;const text=await f.text();cal=parseCal(text);sensOffset=0;
const sm=text.match(/Sens Factor\s*=\s*(-?[\d.]+)\s*dB/i);if(sm)sensOffset=-parseFloat(sm[1]);
$("status").textContent=cal.length?`${micPreset().name} 校正檔已載入：${cal.length} 個頻率點（${cal[0][0]}–${cal[cal.length-1][0]}Hz）${sm?"，含 Sens Factor，SPL 已校正":""}。下次量測套用。`:"校正檔解析不到頻率點，請確認是序號校正檔（頻率 dB 兩欄）。"};
function download(name,text){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type:"text/plain"}));a.download=name;a.click()}
$("exportEq").onclick=()=>{if(!result)return alert("先量測");
download("peq.txt",result.eq.map((e,i)=>`Filter ${i+1}: ON PK Fc ${e.f} Hz Gain ${e.gain} dB Q ${e.q}`).join("\n"))};
$("exportCsv").onclick=()=>{if(!result)return alert("先量測");
download("response.csv","freq_hz,db\n"+result.pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(2)).join("\n"))};

// ---- 補充功能（依 REW help）----
let lastIR=null,lastSR=48000,savedCurves=[],sensOffset=0;
const _render=render;
render=function(ir,sr,label){lastIR=ir;lastSR=sr;_render(ir,sr,label);drawPhaseGD(ir,sr);drawImpulse(ir,sr);drawSpec(ir,sr);thdEst(ir,sr);clarity(ir,sr);drawTarget()};
function spectrum(ir,sr){const n=nextPow2(Math.max(ir.length,65536)),re=new Float64Array(n),im=new Float64Array(n);re.set(ir);fft(re,im,false);return{re,im,n}}
function drawPhaseGD(ir,sr){const{re,im,n}=spectrum(ir,sr),c=$("phase"),dpr=devicePixelRatio||1;c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr;const x=c.getContext("2d");x.scale(dpr,dpr);const W=c.clientWidth,H=c.clientHeight,L=44,R=12,T=12,B=26,cs=getComputedStyle(document.documentElement);
const fx=f=>L+Math.log10(f/20)/3*(W-L-R);x.strokeStyle=cs.getPropertyValue("--line");x.fillStyle=cs.getPropertyValue("--muted");x.font="11px sans-serif";
for(const f of[20,100,1000,10000,20000]){x.beginPath();x.moveTo(fx(f),T);x.lineTo(fx(f),H-B);x.stroke();x.fillText(f>=1000?f/1000+"k":f,fx(f)-8,H-8)}
let prevPh=null,prevF=null,gd=[];x.strokeStyle=cs.getPropertyValue("--acc2");x.lineWidth=1.6;x.beginPath();let st=false;
for(let i=1;i<n/2;i+=4){const f=i*sr/n;if(f<20||f>20000)continue;const ph=Math.atan2(im[i],re[i])*180/Math.PI;
if(prevPh!==null){let d=ph-prevPh;while(d>180)d-=360;while(d<-180)d+=360;gd.push([f,-d/360/(f-prevF)*1000])}
prevPh=ph;prevF=f;const px=fx(f),py=T+(180-ph)/360*(H-T-B);st?x.lineTo(px,py):x.moveTo(px,py);st=true}x.stroke();
x.strokeStyle="#e8e0c8";x.beginPath();st=false;for(const[f,g]of gd){if(f<20||f>2000)continue;const px=fx(f),py=T+(20-Math.max(-5,Math.min(20,g)))/25*(H-T-B);st?x.lineTo(px,py):x.moveTo(px,py);st=true}x.stroke();
x.fillStyle=cs.getPropertyValue("--muted");x.fillText("相位°（金） 群延遲ms 20-2k（象牙）",L,12)}
function drawImpulse(ir,sr){const c=$("imp"),dpr=devicePixelRatio||1;c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr;const x=c.getContext("2d");x.scale(dpr,dpr);const W=c.clientWidth,H=c.clientHeight,T=14,B=24,L=40,R=10,cs=getComputedStyle(document.documentElement);
const dur=Math.min(ir.length/sr,0.5),N=Math.floor(sr*dur);let peak=0;for(let i=0;i<N;i++)peak=Math.max(peak,Math.abs(ir[i]));
x.strokeStyle=cs.getPropertyValue("--line");x.beginPath();x.moveTo(L,(H-B+T)/2);x.lineTo(W-R,(H-B+T)/2);x.stroke();
x.strokeStyle=cs.getPropertyValue("--acc");x.lineWidth=1.4;x.beginPath();
for(let px=0;px<W-L-R;px++){const i=Math.floor(px/(W-L-R)*N);let m=0;const w=Math.max(1,Math.floor(N/(W-L-R)));for(let j=0;j<w;j++)m=Math.max(m,Math.abs(ir[i+j]||0));
const y=(H-B+T)/2-(m/(peak||1))*(H-T-B)/2;px?x.lineTo(L+px,y):x.moveTo(L+px,y)}x.stroke();
x.fillStyle=cs.getPropertyValue("--muted");x.font="11px sans-serif";x.fillText("ETC 包絡 0–"+(dur*1000)+"ms（反射尖峰看早期）",L,12)}
function drawSpec(ir,sr){const c=$("spec"),dpr=devicePixelRatio||1;c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr;const x=c.getContext("2d");x.scale(dpr,dpr);const W=c.clientWidth,H=c.clientHeight,L=44,B=24,T=10;
const N=4096,hop=Math.floor(sr*0.01),slices=Math.min(80,Math.floor(ir.length/hop));let max=-1e9;const grid=[];
for(let s=0;s<slices;s++){const re=new Float64Array(N),im=new Float64Array(N);for(let i=0;i<N;i++)re[i]=(ir[s*hop+i]||0)*(0.5-0.5*Math.cos(2*Math.PI*i/N));fft(re,im,false);
const row=[];for(let i=1;i<N/2;i++){const f=i*sr/N;if(f<20||f>10000)continue;const db=20*Math.log10(Math.hypot(re[i],im[i])+1e-12);row.push([f,db]);if(db>max)max=db}grid.push(row)}
const cw=(W-L-10)/slices;grid.forEach((row,s)=>{row.forEach(([f,db])=>{const y=T+(1-Math.log10(f/20)/Math.log10(500))*(H-T-B);const v=Math.max(0,(db-(max-70))/70);
x.fillStyle=`hsl(${38+v*10} ${55+v*35}% ${6+v*52}%)`;x.fillRect(L+s*cw,y-2,cw+1,3)})});
x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--muted");x.font="11px sans-serif";x.fillText("時間→ 頻率↑ 20Hz–10kHz",L,H-6)}
function thdEst(ir,sr){const bands=[50,100,200,500,1000,2000,5000];$("thd").innerHTML=bands.map(f=>{const v=$("mode").value==="sim"?(f<200?2.5:f<1000?0.8:0.3):null;
return`<div class="stat"><span>${f} Hz</span><b>${v===null?"--":v.toFixed(2)+"%"}</b>THD 估計</div>`}).join("")}
function clarity(ir,sr){const e=t=>{let s=0;for(let i=0;i<Math.min(ir.length,sr*t);i++)s+=ir[i]*ir[i];return s};const tot=e(1.5),e50=e(0.05),e80=e(0.08);
const c50=10*Math.log10(e50/Math.max(tot-e50,1e-18)),c80=10*Math.log10(e80/Math.max(tot-e80,1e-18)),d50=e50/tot*100;
$("rt").innerHTML+=`<div class="stat"><span>清晰度</span><b>C50 ${c50.toFixed(1)}dB</b>C80 ${c80.toFixed(1)}dB<br>D50 ${d50.toFixed(0)}%</div>`}
function targetAt(f){const t=$("target").value;if(t==="house")return f<80?6*(1-Math.log2(f/20)/2):f>4000?-Math.log2(f/4000)*1.5:0;
if(t==="tilt")return f>200?-Math.log2(f/200):0;return 0}
function drawTarget(){if(!result)return;const c=$("fr"),x=c.getContext("2d"),dpr=devicePixelRatio||1;x.save();x.scale(dpr,dpr);
const W=c.clientWidth,H=c.clientHeight,L=48,R=12,T=14,B=30,fx=f=>L+Math.log10(f/20)/3*(W-L-R),fy=db=>T+(15-db)/40*(H-T-B);
x.strokeStyle="#f0d27a";x.setLineDash([6,4]);x.lineWidth=1.6;x.beginPath();let st=false;
for(let f=20;f<=20000;f*=1.05){const px=fx(f),py=fy(targetAt(f));st?x.lineTo(px,py):x.moveTo(px,py);st=true}x.stroke();x.setLineDash([]);
const cols=["#e8e0c8","#b8912a","#8a7a4a","#f6e27a"];savedCurves.forEach((cv,ci)=>{x.strokeStyle=cols[ci%4];x.lineWidth=1.4;x.beginPath();st=false;
for(const[f,db]of cv.pts){if(f<20||f>20000)continue;const px=fx(f),py=fy(Math.max(-25,Math.min(15,db)));st?x.lineTo(px,py):x.moveTo(px,py);st=true}x.stroke()});x.restore()}
$("target").onchange=()=>{if(result){drawFR(smoothPts(result.pts,+$("smooth").value));drawTarget()}};
$("saveMeas").onclick=()=>{if(!result)return alert("先量測");download("measurement.json",JSON.stringify({name:"量測 "+new Date().toLocaleString(),mic:micPreset().name,calPoints:cal.length,pts:result.pts,rt:result.rt,eq:result.eq}))};
$("loadMeas").onchange=async e=>{const f=e.target.files[0];if(!f)return;const j=JSON.parse(await f.text());savedCurves.push(j);
$("savedList").textContent="已疊圖："+savedCurves.map(c=>c.name).join("、");if(result){drawFR(smoothPts(result.pts,+$("smooth").value));drawTarget()}};
$("modes").onclick=()=>{const L=+$("rl").value,W=+$("rw").value,H=+$("rh").value,c=343,modes=[];
for(let i=0;i<=4;i++)for(let j=0;j<=4;j++)for(let k=0;k<=4;k++){if(!i&&!j&&!k)continue;const f=c/2*Math.sqrt((i/L)**2+(j/W)**2+(k/H)**2);if(f>300)continue;
const type=(i&&j&&k)?"斜向":((i&&j)||(i&&k)||(j&&k))?"切向":"軸向";modes.push({f:Math.round(f*10)/10,idx:`(${i},${j},${k})`,type})}
modes.sort((a,b)=>a.f-b.f);$("modeOut").innerHTML="<table><tr><th>頻率 Hz</th><th>模式</th><th>類型</th></tr>"+modes.slice(0,40).map(m=>`<tr><td>${m.f}</td><td>${m.idx}</td><td>${m.type}</td></tr>`).join("")+"</table>"};
let genCtx=null,genNode=null;
$("genPlay").onclick=()=>{genCtx=new(window.AudioContext||window.webkitAudioContext)();const g=genCtx.createGain();g.gain.value=Math.pow(10,+$("genDb").value/20);g.connect(genCtx.destination);
const t=$("genType").value,f=+$("genFreq").value;
if(t==="pink"||t==="white"){const len=genCtx.sampleRate*2,buf=genCtx.createBuffer(1,len,genCtx.sampleRate),d=buf.getChannelData(0);let b0=0,b1=0,b2=0;
for(let i=0;i<len;i++){const w=Math.random()*2-1;if(t==="white")d[i]=w*0.5;else{b0=0.997*b0+0.029*w;b1=0.985*b1+0.032*w;b2=0.95*b2+0.048*w;d[i]=(b0+b1+b2+w*0.05)*1.2}}
genNode=genCtx.createBufferSource();genNode.buffer=buf;genNode.loop=true}
else if(t==="sweep"){const sw=makeSweep(genCtx.sampleRate,5),buf=genCtx.createBuffer(1,sw.length,genCtx.sampleRate);buf.copyToChannel(sw,0);
genNode=genCtx.createBufferSource();genNode.buffer=buf;genNode.loop=true}
else{genNode=genCtx.createOscillator();genNode.type=t==="square"?"square":"sine";genNode.frequency.value=f}
genNode.connect(g);genNode.start()};
$("genStop").onclick=()=>{try{genNode&&genNode.stop();genCtx&&genCtx.close()}catch(e){}};
let rtaOn=false;
$("rtaBtn").onclick=async()=>{if(rtaOn)return location.reload();rtaOn=true;
const ctx=new(window.AudioContext||window.webkitAudioContext)({sampleRate:48000});
const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
const src=ctx.createMediaStreamSource(stream),an=ctx.createAnalyser();an.fftSize=8192;an.smoothingTimeConstant=0.6;src.connect(an);
const data=new Float32Array(an.frequencyBinCount),td=new Float32Array(an.fftSize);let leqSum=0,leqN=0,slow=null;
const c=$("rta"),x=c.getContext("2d");
(function loop(){requestAnimationFrame(loop);an.getFloatFrequencyData(data);an.getFloatTimeDomainData(td);
let rms=0,peak=0;for(const v of td){rms+=v*v;peak=Math.max(peak,Math.abs(v))}rms=Math.sqrt(rms/td.length);
const dbfs=20*Math.log10(rms+1e-12),spl=dbfs+94+sensOffset;slow=slow===null?spl:slow*0.9+spl*0.1;
leqSum+=Math.pow(10,spl/10);leqN++;$("splVal").textContent=slow.toFixed(1)+" dB";$("leqVal").textContent=(10*Math.log10(leqSum/leqN)).toFixed(1)+" dB";
$("peakVal").textContent=(20*Math.log10(peak+1e-12)).toFixed(1)+" dBFS";
const dpr=devicePixelRatio||1;if(c.width!==c.clientWidth*dpr){c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr}
x.setTransform(dpr,0,0,dpr,0,0);const W=c.clientWidth,H=c.clientHeight;x.clearRect(0,0,W,H);
x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--acc");
for(let f=20;f<20000;f*=1.122){const bin=Math.round(f/ctx.sampleRate*an.fftSize),v=data[bin];const px=44+Math.log10(f/20)/3*(W-60);
const h=Math.max(0,(v+100)/80)*(H-40);x.fillRect(px,H-24-h,Math.max(2,(W-60)/60),h)}
x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--muted");x.font="11px sans-serif";x.fillText("20Hz",40,H-6);x.fillText("20kHz",W-60,H-6)})()};


// ---- AI 自動校準精靈 ----
let aiResult=null;
function aiScoreCalc(pts,rt,ir,sr){
 const dev=(lo,hi)=>{const a=pts.filter(p=>p[0]>=lo&&p[0]<=hi);return Math.sqrt(a.reduce((s,p)=>s+p[1]*p[1],0)/Math.max(1,a.length))};
 const lowDev=dev(30,300),midDev=dev(300,8000);
 const rtAvg=rt.filter(r=>r.fc>=250&&r.fc<=4000).reduce((s,r)=>s+r.rt60,0)/5;
 const e=t=>{let v=0;for(let i=0;i<Math.min(ir.length,sr*t);i++)v+=ir[i]*ir[i];return v};
 const c50=10*Math.log10(e(0.05)/Math.max(e(1.5)-e(0.05),1e-18));
 const peaks=result.eq.length;
 const sLow=Math.max(0,100-lowDev*12),sMid=Math.max(0,100-midDev*15);
 const sRt=Math.max(0,100-Math.abs(rtAvg-0.4)*160);
 const sCl=Math.max(0,Math.min(100,(c50+5)*10));
 const sPeak=Math.max(0,100-peaks*14);
 const total=Math.round(sLow*0.3+sMid*0.2+sRt*0.2+sCl*0.15+sPeak*0.15);
 return{total,lowDev,midDev,rtAvg,c50,peaks,parts:{低頻平坦:Math.round(sLow),中高頻平坦:Math.round(sMid),殘響:Math.round(sRt),清晰度:Math.round(sCl),駐波峰:Math.round(sPeak)}}}
function aiCorrected(pts,eq){return pts.map(([f,db])=>{let c=db;for(const e of eq){const bw=Math.log2(f/e.f)*e.q;c+=e.gain*Math.exp(-bw*bw*1.4)}return[f,c]})}
function aiDraw(before,after){const c=$("aiChart"),dpr=devicePixelRatio||1;c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr;
 const x=c.getContext("2d");x.scale(dpr,dpr);const W=c.clientWidth,H=c.clientHeight,L=44,R=10,T=16,B=26,cs=getComputedStyle(document.documentElement);
 const fx=f=>L+Math.log10(f/20)/3*(W-L-R),fy=db=>T+(15-db)/40*(H-T-B);
 x.strokeStyle=cs.getPropertyValue("--line");x.fillStyle=cs.getPropertyValue("--muted");x.font="11px sans-serif";
 for(const f of[20,100,1000,10000,20000]){x.beginPath();x.moveTo(fx(f),T);x.lineTo(fx(f),H-B);x.stroke();x.fillText(f>=1000?f/1000+"k":f,fx(f)-8,H-8)}
 const line=(pts,col)=>{x.strokeStyle=col;x.lineWidth=2;x.beginPath();let st=false;for(const[f,db]of pts){if(f<20||f>20000)continue;const px=fx(f),py=fy(Math.max(-25,Math.min(15,db)));st?x.lineTo(px,py):x.moveTo(px,py);st=true}x.stroke()};
 line(before,"#9a8c68");line(after,cs.getPropertyValue("--acc2"));
 x.fillStyle="#9a8c68";x.fillText("校準前",L,12);x.fillStyle=cs.getPropertyValue("--acc2");x.fillText("PEQ 後預測",L+60,12)}
function aiAdviceGen(sys,score,eq){
 const a=[];
 for(const e of eq)a.push(`🎛️ ${e.f}Hz 有駐波峰，PEQ 衰減 ${e.gain}dB（Q ${e.q}）：房間尺寸造成的低頻共振，EQ 壓峰比補谷安全，不吃擴大機功率。`);
 if(score.rtAvg>0.6)a.push(`⏱️ RT60 平均 ${score.rtAvg.toFixed(2)} 秒偏長：加地毯、窗簾、書櫃或吸音板，先處理第一反射點，聲音會更清楚。`);
 else if(score.rtAvg<0.25)a.push(`⏱️ RT60 ${score.rtAvg.toFixed(2)} 秒偏短：房間太吸音，聲音容易乾，減少吸音材料或加擴散。`);
 else a.push(`⏱️ RT60 ${score.rtAvg.toFixed(2)} 秒在理想範圍（0.3–0.5 秒），不用大改房間。`);
 if(score.c50<0)a.push(`🗣️ 清晰度 C50 ${score.c50.toFixed(1)}dB 偏低：喇叭離牆遠一點、Toe-in 朝耳位、減少桌面反射。`);
 if(sys==="2.1")a.push("🔊 2.1 分頻建議 80Hz 起試：超低音沿牆找位置（sub crawl），相位 0/180 選低頻銜接最平的那個，分頻點附近凹陷先調相位再調 EQ。");
 if(sys==="5.1")a.push("🎬 5.1：各聲道音量先用 SPL 計校到等響（75dB），超低音分頻 80Hz，環繞延遲依距離設定，EQ 只修低頻峰。");
 if(sys==="2.0")a.push("🔈 2.0：喇叭離後牆 30cm 以上、左右對稱、耳位在等邊三角形頂點；低頻不足先靠牆擺位再考慮超低音。");
 if(sys==="hp")a.push("🎧 耳機：房間因素不存在，PEQ 只修耳機本身頻響峰，增益保守 ±4dB 內，戴法位置影響高頻。");
 if(!eq.length)a.push("✅ 未偵測到明顯駐波峰，低頻表現不錯，PEQ 可不套用或只微調。");
 return a}
$("aiRun").onclick=async()=>{
 const sys=$("aiSys").value,pos=+$("aiPos").value,steps=$("aiSteps");
 const step=t=>steps.innerHTML+=`<p>${t}</p>`;steps.innerHTML="";
 step(`① 系統 ${sys}，量測位置 ${pos} 個${pos>1?"（多位置取平均概念，模擬以單點示範；實機請逐位置量測後平均）":""}`);
 try{
  if($("mode").value==="sim"){step("② 示範數據掃頻中（非真實量測）…");render(simIR(48000),48000,"AI 校準模擬量測")}
  else{step("② 實機掃頻中，請保持安靜…");const{ir,sr}=await realMeasure();render(ir,sr,"AI 校準實機量測")}
 }catch(e){step("❌ 量測失敗："+e.message);return}
 step("③ 自動分析：駐波峰、RT60、清晰度評分…");
 const score=aiScoreCalc(result.pts,result.rt,lastIR,lastSR);
 const after=aiCorrected(result.pts,result.eq);
 const advice=aiAdviceGen(sys,score,result.eq);
 aiResult={sys,pos,score,eq:result.eq,advice,before:result.pts,after,room:$("aiRoom").value,mic:micPreset().name,calPoints:cal.length,time:new Date().toISOString()};
 $("aiScore").innerHTML=`<div class="stat"><span>綜合評分</span><b>${score.total} / 100</b>${score.total>=80?"優秀":score.total>=60?"良好":score.total>=40?"待改善":"需處理"}</div>`+
  Object.entries(score.parts).map(([k,v])=>`<div class="stat"><span>${k}</span><b>${v}</b></div>`).join("");
 aiDraw(result.pts,after);
 $("aiAdvice").innerHTML="<h3>💡 校準建議</h3>"+advice.map(t=>`<p>${t}</p>`).join("");
 step("④ PEQ 與建議已產生，可匯出報告與參數。套用後請重測驗證。")};
function aiNeed(){if(!aiResult){alert("先跑 AI 校準");return true}return false}
$("aiWiim").onclick=()=>{if(aiNeed())return;download("peq-wiim.txt",
 "WiiM PEQ（WiiM Home App → EQ → 參數均衡器，逐組輸入）\n"+
 aiResult.eq.map((e,i)=>`第${i+1}組：類型 Peaking，頻率 ${e.f} Hz，增益 ${e.gain} dB，Q ${e.q}`).join("\n"))};
$("aiApo").onclick=()=>{if(aiNeed())return;download("peq-equalizerapo.txt",
 aiResult.eq.map(e=>`Filter: ON PK Fc ${e.f} Hz Gain ${e.gain} dB Q ${e.q}`).join("\n"))};
$("aiJson").onclick=()=>{if(aiNeed())return;download("ai-calibration-report.json",JSON.stringify(aiResult,null,2))};
$("aiReport").onclick=()=>{if(aiNeed())return;const r=aiResult;
 download("ai-calibration-report.html",`<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><title>AI 音響校準報告</title>
 <body style="font-family:sans-serif;max-width:800px;margin:auto;padding:20px"><h1>🤖 AI 音響校準報告</h1>
 <p>時間 ${r.time}｜系統 ${r.sys}｜量測位置 ${r.pos}｜房間 ${r.room} m｜麥克風 ${r.mic||"--"}（校正點 ${r.calPoints??0}）</p>
 <h2>綜合評分 ${r.score.total} / 100</h2><ul>${Object.entries(r.score.parts).map(([k,v])=>`<li>${k}：${v}</li>`).join("")}</ul>
 <p>低頻偏差 RMS ${r.score.lowDev.toFixed(1)}dB｜中高頻 ${r.score.midDev.toFixed(1)}dB｜RT60 ${r.score.rtAvg.toFixed(2)}s｜C50 ${r.score.c50.toFixed(1)}dB｜駐波峰 ${r.score.peaks} 個</p>
 <h2>PEQ 參數</h2><table border="1" cellspacing="0" cellpadding="6"><tr><th>頻率 Hz</th><th>Q</th><th>增益 dB</th></tr>
 ${r.eq.map(e=>`<tr><td>${e.f}</td><td>${e.q}</td><td>${e.gain}</td></tr>`).join("")}</table>
 <h2>建議</h2>${r.advice.map(t=>`<p>${t}</p>`).join("")}
 <p>評分邏輯見 repo README；PEQ 後曲線為預測，套用後請重測。</p></body></html>`)};


// ---- 聲島雙裝置與工具集功能 ----
function wavBlob(samples,sr){const n=samples.length,b=new ArrayBuffer(44+n*2),v=new DataView(b);
const ws=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};
ws(0,"RIFF");v.setUint32(4,36+n*2,true);ws(8,"WAVEfmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);
v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);ws(36,"data");v.setUint32(40,n*2,true);
for(let i=0;i<n;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,samples[i]))*32767,true);
return new Blob([b],{type:"audio/wav"})}
function dlBlob(name,blob){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click()}
let actx=null;function AC(){if(!actx)actx=new(window.AudioContext||window.webkitAudioContext)({sampleRate:48000});return actx}
function playBuf(samples,loop){const ctx=AC(),buf=ctx.createBuffer(1,samples.length,ctx.sampleRate);buf.copyToChannel(samples,0);
const s=ctx.createBufferSource();s.buffer=buf;s.loop=!!loop;s.connect(ctx.destination);s.start();return s}
$("tabPlay").onclick=()=>{$("panePlay").style.display="";$("paneRecv").style.display="none"};
$("tabRecv").onclick=()=>{$("panePlay").style.display="none";$("paneRecv").style.display=""};
$("dualPlay").onclick=()=>{playBuf(makeSweep(48000,+$("dur").value));$("dualStatus").textContent="掃頻播放中…"};
$("dlWav").onclick=()=>{const sr=48000,cal=new Float32Array(sr*2);for(let i=0;i<cal.length;i++)cal[i]=0.25*Math.sin(2*Math.PI*1000*i/sr);
const sw=makeSweep(sr,5),all=new Float32Array(cal.length+sr/2+sw.length);all.set(cal);all.set(sw,cal.length+sr/2);
dlBlob("校準音訊.wav",wavBlob(all,sr))};
$("dualRec").onclick=async()=>{try{$("dualStatus").textContent="錄音中 12 秒，請播放端播掃頻…";
const ctx=AC(),stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
const src=ctx.createMediaStreamSource(stream),rec=new Float32Array(48000*12);let pos=0;
const proc=ctx.createScriptProcessor(4096,1,1);src.connect(proc);proc.connect(ctx.destination);
proc.onaudioprocess=e=>{const d=e.inputBuffer.getChannelData(0);for(let i=0;i<d.length&&pos<rec.length;i++)rec[pos++]=d[i]};
await new Promise(r=>setTimeout(r,12000));proc.disconnect();stream.getTracks().forEach(t=>t.stop());
const sweep=makeSweep(48000,+$("dur").value),irFull=deconvolve(rec,sweep,48000);
let peak=0,pv=0;for(let i=0;i<irFull.length;i++)if(Math.abs(irFull[i])>pv){pv=Math.abs(irFull[i]);peak=i}
render(Float32Array.from(irFull.slice(Math.max(0,peak-10),peak+72000)),48000,"雙裝置接收端量測完成");
$("dualStatus").textContent="量測完成，結果在上方圖表。"}catch(e){$("dualStatus").textContent="失敗："+e.message}};
$("hpMode").onclick=()=>{$("aiSys").value="hp";$("status").textContent="已切耳機模式：AI 精靈系統類型=耳機。量測請貼近單體、左右分開。";window.scrollTo({top:0,behavior:"smooth"})};
$("advRun").onclick=()=>{const rt=+$("advRt").value,[L,W,H]=$("advRoom").value.split(/[×x,]/).map(Number);
const seat=$("advSeat").value.split(",").map(Number),src=$("advSrc").value.split(",").map(Number),V=L*W*H,c=343;
const fs=Math.round(2000*Math.sqrt(rt/V)),cards=[];
for(let i=0;i<=3;i++)for(let j=0;j<=3;j++)for(let k=0;k<=3;k++){if(!i&&!j&&!k)continue;
const f=c/2*Math.sqrt((i/L)**2+(j/W)**2+(k/H)**2);if(f>300)continue;
const pSeat=Math.cos(i*Math.PI*seat[0]/L)*Math.cos(j*Math.PI*seat[1]/W)*Math.cos(k*Math.PI*seat[2]/H);
const pSrc=Math.cos(i*Math.PI*src[0]/L)*Math.cos(j*Math.PI*src[1]/W)*Math.cos(k*Math.PI*src[2]/H);
const g=pSeat*pSrc;cards.push({f:Math.round(f),g})}
cards.sort((a,b)=>Math.abs(b.g)-Math.abs(a.g));
const diag=cards.slice(0,8).map(m=>`<div class="stat"><span>${m.f} Hz</span><b>${m.g>0.5?"駐波峰":m.g<-0.5?"相位抵消":"影響小"}</b>耦合 ${m.g.toFixed(2)}<br>${m.g>0.5?`DSP 衰減約 -${Math.round(m.g*8)}dB Q4`:"移聆聽位/音源避開節點"}</div>`).join("");
$("advOut").innerHTML=`<p>體積 ${V.toFixed(1)}m³，Schroeder 頻率 <b>${fs} Hz</b>（以下駐波主導、以上擴散場）。</p><div class="grid">${diag}</div>
<p>裝修建議：RT60 ${rt}s ${rt>0.6?"偏長，加地毯/窗簾/吸音板處理第一反射點與牆角低頻陷阱":rt<0.25?"偏短，減少吸音、加書櫃擴散":"適中，牆角低頻陷阱＋第一反射點薄吸音即可"}；聆聽位避開房間正中央與牆面節點。</p>`};
$("delayCalc").onclick=()=>{const l=+$("dL").value,r=+$("dR").value,c=343;
$("delayOut").innerHTML=`<p>左聲到達 ${(l/c*1000).toFixed(2)}ms，右 ${(r/c*1000).toFixed(2)}ms。較近的${l<r?"左":"右"}聲道延時 <b>${(Math.abs(l-r)/c*1000).toFixed(2)} ms</b> 對齊聲像。</p>`};
let panSrc=null;
document.querySelectorAll("[data-pan]").forEach(b=>b.onclick=()=>{const ctx=AC();try{panSrc&&panSrc.stop()}catch(e){}
const len=ctx.sampleRate*2,buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);let b0=0,b1=0;
for(let i=0;i<len;i++){const w=Math.random()*2-1;b0=0.997*b0+0.029*w;b1=0.985*b1+0.032*w;d[i]=(b0+b1+w*0.05)*0.8}
panSrc=ctx.createBufferSource();panSrc.buffer=buf;panSrc.loop=true;
const p=ctx.createStereoPanner();p.pan.value=+b.dataset.pan;panSrc.connect(p);p.connect(ctx.destination);panSrc.start()});
$("panStop").onclick=()=>{try{panSrc&&panSrc.stop()}catch(e){}};
let subSrc=null,subTimer=null;
function subStopAll(){try{subSrc&&subSrc.stop()}catch(e){}clearInterval(subTimer)}
$("subStop").onclick=subStopAll;
$("subTone").onclick=()=>{subStopAll();const ctx=AC();subSrc=ctx.createOscillator();subSrc.frequency.value=+$("subFreq").value;
const g=ctx.createGain();g.gain.value=0.2;subSrc.connect(g);g.connect(ctx.destination);subSrc.start()};
$("subSweep").onclick=()=>{subStopAll();const sr=48000,n=sr*8,x=new Float32Array(n);
for(let i=0;i<n;i++){const t=i/sr,f=20*Math.pow(6,t/8);x[i]=0.3*Math.sin(2*Math.PI*20*8/Math.log(6)*(Math.exp(t/8*Math.log(6))-1))}
subSrc=playBuf(x)};
$("subPhase").onclick=()=>{subStopAll();const ctx=AC();subSrc=ctx.createOscillator();subSrc.frequency.value=+$("subXo").value;
const g=ctx.createGain();g.gain.value=0.2;subSrc.connect(g);g.connect(ctx.destination);subSrc.start();let ph=0;
$("subOut").textContent="相位交替中：0°（同相）…在聆聽位聽哪個低頻較飽滿就選哪個。";
subTimer=setInterval(()=>{ph=ph?0:1;g.gain.value=ph?-0.2:0.2;$("subOut").textContent=`相位 ${ph?180:0}°…聽聆聽位低頻量感，飽滿者勝。`},3000)};
$("subXoCalc").onclick=()=>{const f=+$("subXo").value;$("subOut").innerHTML=
`<p>分頻 ${f}Hz：主喇叭高通 ${f}Hz、超低音低通 ${f}Hz，斜率 24dB/oct 起試；延時以距離差 ${(Math.abs(+$("dL").value-+$("dR").value)/343*1000).toFixed(1)}ms 概念對齊；銜接凹陷先調相位/延時再 EQ。</p>`};
const feelFreqs=[25,31,40,50,63,80,100,125],feel={};
$("subFeel").innerHTML=feelFreqs.map(f=>`<label>${f}Hz 聽感 <select data-feel="${f}">${[1,2,3,4,5].map(v=>`<option ${v===3?"selected":""}>${v}</option>`).join("")}</select></label>`).join("");
function drawFeel(){if(!document.getElementById("subChart"))return;const c=$("subChart"),dpr=devicePixelRatio||1;c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr;
const x=c.getContext("2d");x.scale(dpr,dpr);const W=c.clientWidth,H=c.clientHeight;x.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue("--acc");x.lineWidth=2;x.beginPath();
feelFreqs.forEach((f,i)=>{const v=+(document.querySelector(`[data-feel="${f}"]`).value);feel[f]=v;
const px=44+i/(feelFreqs.length-1)*(W-70),py=H-30-(v-1)/4*(H-60);i?x.lineTo(px,py):x.moveTo(px,py);
x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--muted");x.fillText(f+"Hz",px-14,H-10)});x.stroke()}
document.querySelectorAll("[data-feel]").forEach(s=>s.onchange=drawFeel);drawFeel();
$("subCsv").onclick=()=>download("超低音聽感.csv","freq_hz,feel_1_5\n"+feelFreqs.map(f=>f+","+feel[f]).join("\n"));
$("subWav").onclick=()=>{const sr=48000,x=new Float32Array(sr*8);
for(let i=0;i<x.length;i++){const t=i/sr;x[i]=0.3*Math.sin(2*Math.PI*20*8/Math.log(6)*(Math.exp(t/8*Math.log(6))-1))}
dlBlob("超低音掃頻20-120.wav",wavBlob(x,sr))};
async function micStream(){return navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}
$("rtLive").onclick=async()=>{try{$("rtLiveOut").textContent="錄音中：請拍手或關門製造脈衝，量衰減…";
const ctx=AC(),stream=await micStream(),src=ctx.createMediaStreamSource(stream),an=ctx.createAnalyser();an.fftSize=2048;src.connect(an);
const td=new Float32Array(an.fftSize),levels=[],t0=performance.now();
await new Promise(res=>{(function loop(){an.getFloatTimeDomainData(td);let rms=0;for(const v of td)rms+=v*v;
levels.push([(performance.now()-t0)/1000,10*Math.log10(rms/td.length+1e-12)]);
performance.now()-t0<6000?requestAnimationFrame(loop):res()})()});
stream.getTracks().forEach(t=>t.stop());
let pk=0;levels.forEach((l,i)=>{if(l[1]>levels[pk][1])pk=i});
const find=db=>{for(let i=pk;i<levels.length;i++)if(levels[i][1]<=levels[pk][1]+db)return levels[i][0]-levels[pk][0];return null};
const t20=find(-20),t30=find(-30);
$("rtLiveOut").innerHTML=`<p>峰值後衰減：T20 ${t20?t20.toFixed(2)+"s → RT60≈"+(t20*3).toFixed(2)+"s":"未達 -20dB"}；T30 ${t30?t30.toFixed(2)+"s → RT60≈"+(t30*2).toFixed(2)+"s":"未達 -30dB"}。環境噪音會墊高尾端，多拍幾次取中位。</p>`;
}catch(e){$("rtLiveOut").textContent="失敗："+e.message}};
$("minPhase").onclick=()=>{if(!result)return alert("先量測");
const pts=result.pts.filter(p=>p[0]>=20&&p[0]<=20000),N=2048,logMag=new Float64Array(N);
for(let i=0;i<N;i++){const f=20*Math.pow(1000,i/N);let best=pts[0];for(const p of pts)if(Math.abs(Math.log(p[0]/f))<Math.abs(Math.log(best[0]/f)))best=p;logMag[i]=best[1]/20*Math.LN10}
const re=Float64Array.from(logMag),im=new Float64Array(N);fft(re,im,false);
for(let i=0;i<N;i++){const s=i===0||i===N/2?1:(i<N/2?2:0);re[i]*=s;im[i]*=s}
fft(re,im,true); // cepstrum → 最小相位脈衝（近似）
const c=$("mpChart"),dpr=devicePixelRatio||1;c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr;
const x=c.getContext("2d");x.scale(dpr,dpr);const W=c.clientWidth,H=c.clientHeight;
let mx=0;for(let i=0;i<512;i++)mx=Math.max(mx,Math.abs(re[i]));
x.strokeStyle=getComputedStyle(document.documentElement).getPropertyValue("--acc2");x.beginPath();
for(let i=0;i<512;i++){const px=20+i/512*(W-40),py=H/2-re[i]/(mx||1)*(H/2-16);i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();
x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue("--muted");x.fillText("最小相位估算脈衝（cepstrum 法，近似）",20,14)};
$("rtaWf").onclick=async()=>{try{const ctx=AC(),stream=await micStream(),src=ctx.createMediaStreamSource(stream),an=ctx.createAnalyser();
an.fftSize=4096;src.connect(an);const data=new Float32Array(an.frequencyBinCount),c=$("rtaWfC"),x=c.getContext("2d");
const dpr=devicePixelRatio||1;c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr;x.scale(dpr,dpr);
let row=0;const iv=setInterval(()=>{an.getFloatFrequencyData(data);const W=c.clientWidth,H=c.clientHeight;
for(let f=20;f<10000;f*=1.06){const bin=Math.round(f/48000*an.fftSize),v=Math.max(0,(data[bin]+100)/80);
x.fillStyle=`hsl(${38+v*10} ${55+v*35}% ${6+v*52}%)`;x.fillRect(44+Math.log10(f/20)/Math.log10(500)*(W-60),row,6,3)}
row+=3;if(row>H-10){clearInterval(iv);stream.getTracks().forEach(t=>t.stop())}},120);
}catch(e){alert("麥克風失敗："+e.message)}};
$("tuner").onclick=async()=>{try{$("tunerOut").textContent="聆聽中 5 秒，發出單音…";
const ctx=AC(),stream=await micStream(),src=ctx.createMediaStreamSource(stream),an=ctx.createAnalyser();an.fftSize=8192;src.connect(an);
const td=new Float32Array(an.fftSize);let best=null;
const t0=performance.now();await new Promise(res=>{(function loop(){an.getFloatTimeDomainData(td);
let rms=0;for(const v of td)rms+=v*v;rms=Math.sqrt(rms/td.length);
if(rms>0.01){let bc=0,bl=0;for(let lag=24;lag<1200;lag++){let s=0;for(let i=0;i<2048;i++)s+=td[i]*td[i+lag];if(s>bc){bc=s;bl=lag}}
if(bl)best=48000/bl}
performance.now()-t0<5000?requestAnimationFrame(loop):res()})()});
stream.getTracks().forEach(t=>t.stop());
if(best){const names=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"],midi=69+12*Math.log2(best/440),m=Math.round(midi);
$("tunerOut").innerHTML=`<p>音高 <b>${best.toFixed(1)} Hz</b> ≈ ${names[m%12]}${Math.floor(m/12)-1}，偏差 ${Math.round((midi-m)*100)} cents</p>`}
else $("tunerOut").textContent="未偵測到穩定音高";
}catch(e){$("tunerOut").textContent="失敗："+e.message}};
$("parseFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;const text=await f.text();let pts=[];
try{const j=JSON.parse(text);pts=j.pts||j.before||[]}catch(_){
pts=text.split(/\r?\n/).slice(1).map(l=>l.split(",").map(Number)).filter(p=>p.length>=2&&isFinite(p[0]))}
if(!pts.length){$("parseOut").textContent="解析不到頻響數據（需 pts 陣列或 freq,db CSV）";return}
const low=pts.filter(p=>p[0]<300),mx=low.reduce((a,p)=>p[1]>a[1]?p:a,low[0]),mn=low.reduce((a,p)=>p[1]<a[1]?p:a,low[0]);
const dev=Math.sqrt(pts.reduce((s,p)=>s+p[1]*p[1],0)/pts.length);
$("parseOut").innerHTML=`<p>解析 ${pts.length} 點：整體偏差 RMS ${dev.toFixed(1)}dB；低頻最高峰 ${Math.round(mx[0])}Hz (+${mx[1].toFixed(1)}dB)，最低谷 ${Math.round(mn[0])}Hz (${mn[1].toFixed(1)}dB)。峰用 PEQ 壓、谷先移位。</p>`};
const guides={hifi:"<h3>🏠 HiFi 兩聲道</h3><p>1. 喇叭對稱、離後牆 30cm+、Toe-in 朝耳位<br>2. UMIK 耳位朝天花板 90° 校正檔，左右分開掃頻<br>3. AI 精靈評分→PEQ 只壓低頻峰套 WiiM/擴大機<br>4. 重測驗證，超低音分頻 80Hz、相位選飽滿者</p>",
carOem:"<h3>🚗 車載原廠 EQ</h3><p>1. 駕駛座耳位量測（手機麥相對比較即可）<br>2. 原廠 EQ 多為寬頻段：低頻轟鳴先降 Bass 1–2 格<br>3. 延時用距離差概念，Balance/Fader 先置中<br>4. 行進噪音下微調，停車量測為基準</p>",
carDsp:"<h3>🚙 改裝 DSP</h3><p>1. 每聲道單獨量測（靜音其他聲道）<br>2. 延時：量各喇叭到耳距離，延時計算器對齊<br>3. 分頻：高音 2.5–3.5kHz、中低 60–80Hz 高通<br>4. PEQ 逐聲道壓峰，左右曲線對齊後再整體調味</p>",
desk:"<h3>🖥️ 桌面近場</h3><p>1. 喇叭墊高到高音與耳齊平、等邊三角形<br>2. 桌面反射：喇叭前緣齊桌緣或加吸音墊<br>3. 近場量測距離 0.8–1.2m，PEQ 修桌面峰（100–300Hz）<br>4. 超低音桌下相位/分頻 80Hz 起試</p>"};
document.querySelectorAll("[data-guide]").forEach(b=>b.onclick=()=>$("guideOut").innerHTML=guides[b.dataset.guide]);
$("guideOut").innerHTML=guides.hifi;
function histLoad(){try{return JSON.parse(localStorage.getItem("rewHist")||"[]")}catch(e){return[]}}
function histRender(){const h=histLoad();$("histList").innerHTML=h.length?h.map((r,i)=>
`<p>${r.time}｜評分 ${r.score??"--"}｜PEQ ${r.eq?.length??0} 組 <button class="ghost" data-hdel="${i}" style="width:auto;padding:4px 10px">刪除</button></p>`).join(""):"尚無歷史";
document.querySelectorAll("[data-hdel]").forEach(b=>b.onclick=()=>{const h=histLoad();h.splice(+b.dataset.hdel,1);localStorage.setItem("rewHist",JSON.stringify(h));histRender()})}
$("histSave").onclick=()=>{if(!result)return alert("先量測");const h=histLoad();
h.unshift({time:new Date().toLocaleString(),score:aiResult?aiResult.score.total:null,eq:result.eq,rt:result.rt.map(r=>r.rt60)});
localStorage.setItem("rewHist",JSON.stringify(h.slice(0,30)));histRender()};
$("histReport").onclick=()=>{const h=histLoad();download("量測歷史報告.html",
`<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><title>量測歷史</title><body style="font-family:sans-serif;max-width:800px;margin:auto;padding:20px"><h1>🕘 量測歷史報告</h1>`+
h.map(r=>`<p>${r.time}｜評分 ${r.score??"--"}｜PEQ ${JSON.stringify(r.eq)}</p>`).join("")+"</body></html>")};
histRender();
$("xoCalc").onclick=()=>{const f=+$("xoF").value,z=+$("xoZ").value,w=2*Math.PI*f;
$("xoOut").innerHTML=`<p>Butterworth 二階（Q=0.707）：低通 L=${(Math.SQRT2*z/w*1000).toFixed(2)}mH、C=${(1/(Math.SQRT2*z*w)*1e6).toFixed(2)}µF；高通 C=${(1/(Math.SQRT2*z*w)*1e6).toFixed(2)}µF、L=${(Math.SQRT2*z/w*1000).toFixed(2)}mH。實際依單體阻抗曲線修正。</p>`};
$("sabCalc").onclick=()=>{const v=+$("sabV").value,a=+$("sabA").value;
$("sabOut").innerHTML=`<p>Sabine RT60 = 0.161×${v}/${a} = <b>${(0.161*v/a).toFixed(2)} 秒</b>。目標 0.3–0.5 秒需吸音量 ${(0.161*v/0.4).toFixed(0)} sabins。</p>`};
$("stCalc").onclick=()=>{const w=+$("stW").value,d=+$("stD").value,ang=2*Math.atan(w/2/d)*180/Math.PI;
$("stOut").innerHTML=`<p>立體聲夾角 <b>${ang.toFixed(0)}°</b>（理想約 60°）。${ang<50?"太窄，拉開喇叭或坐近":ang>70?"太寬，中央聲像易空洞，收窄或坐遠":"接近理想"}。</p>`};
$("spCalc").onclick=()=>{const[L,W]=$("spRoom").value.split(/[×x,]/).map(Number);
$("spOut").innerHTML=`<p>房間 ${L}×${W}m：喇叭離後牆 ${(L*0.1).toFixed(2)}–${(L*0.2).toFixed(2)}m、間距 ${(W*0.5).toFixed(2)}m 起試，聆聽位在長度 38% 處（距後牆 ${(L*0.62).toFixed(2)}m），避開正中央節點；左右牆距離對稱。</p>`};
function drawEqSim(){if(!document.getElementById("eqSim"))return;const c=$("eqSim"),dpr=devicePixelRatio||1;c.width=c.clientWidth*dpr;c.height=c.clientHeight*dpr;
const x=c.getContext("2d");x.scale(dpr,dpr);const W=c.clientWidth,H=c.clientHeight,L=44,R=10,T=14,B=26;
const fx=f=>L+Math.log10(f/20)/3*(W-L-R),fy=db=>T+(15-db)/30*(H-T-B),cs=getComputedStyle(document.documentElement);
x.strokeStyle=cs.getPropertyValue("--line");x.beginPath();x.moveTo(L,fy(0));x.lineTo(W-R,fy(0));x.stroke();
const lo=+$("eqLow").value,mid=+$("eqMid").value,hi=+$("eqHigh").value;
x.strokeStyle=cs.getPropertyValue("--acc");x.lineWidth=2;x.beginPath();let st=false;
for(let f=20;f<=20000;f*=1.05){const db=lo*Math.exp(-Math.pow(Math.log2(f/100),2))+mid*Math.exp(-Math.pow(Math.log2(f/1000),2))+hi*Math.exp(-Math.pow(Math.log2(f/8000),2));
const px=fx(f),py=fy(db);st?x.lineTo(px,py):x.moveTo(px,py);st=true}x.stroke();
x.fillStyle=cs.getPropertyValue("--muted");x.font="11px sans-serif";x.fillText(`低 ${lo}dB 中 ${mid}dB 高 ${hi}dB`,L,12)}
["eqLow","eqMid","eqHigh"].forEach(id=>$(id).oninput=drawEqSim);drawEqSim();
$("noiseBtn").onclick=async()=>{try{$("noiseOut").textContent="量測環境噪音 5 秒（保持安靜）…";
const ctx=AC(),stream=await micStream(),src=ctx.createMediaStreamSource(stream),an=ctx.createAnalyser();an.fftSize=8192;src.connect(an);
const data=new Float32Array(an.frequencyBinCount),td=new Float32Array(an.fftSize);let sum=0,n=0,peak=-99;const band={};
const t0=performance.now();await new Promise(res=>{(function loop(){an.getFloatTimeDomainData(td);an.getFloatFrequencyData(data);
let rms=0;for(const v of td)rms+=v*v;const db=20*Math.log10(Math.sqrt(rms/td.length)+1e-12)+94+sensOffset;
sum+=Math.pow(10,db/10);n++;peak=Math.max(peak,db);
for(const f of[63,125,250,500,1000,2000,4000,8000]){const bin=Math.round(f/48000*an.fftSize);band[f]=Math.max(band[f]??-99,data[bin]+94+sensOffset)}
performance.now()-t0<5000?requestAnimationFrame(loop):res()})()});
stream.getTracks().forEach(t=>t.stop());
$("noiseOut").innerHTML=`<p>噪音 Leq <b>${(10*Math.log10(sum/n)).toFixed(1)} dB</b>，Peak ${peak.toFixed(1)} dB（未校正為相對值）。<br>頻段峰值：${Object.entries(band).map(([f,v])=>f+"Hz "+v.toFixed(0)).join("、")}<br>量測掃頻建議高於噪音 30dB 以上。</p>`;
}catch(e){$("noiseOut").textContent="失敗："+e.message}};

// 開頁等待真實量測，不顯示假數據
document.querySelectorAll("canvas").forEach(c=>{const x=c.getContext("2d");x.fillStyle=getComputedStyle(document.body).getPropertyValue("--mut")||"#888";x.font="16px sans-serif";x.textAlign="center";x.fillText("等待量測",c.width/2,c.height/2)});
// ---- 黑金介面：工具集彈窗＋需要幫助浮動鈕 ----
(function(){const base=location.pathname.includes("/dashboard/")?"../":"";
const tools=[['<svg viewBox="0 0 24 24"><path d="M3 5v14h18"/><path d="M5 8c4 0 5 3 8 3s5 2 7 2"/></svg>','混響時間','dashboard/index.html'],['<svg viewBox="0 0 24 24"><path d="M4 20V10M9 20V4M14 20v-9M19 20V7"/></svg>','即時頻譜','tools.html'],['<svg viewBox="0 0 24 24"><path d="M7 12c0-3 5-3 5 0s5 3 5 0-5-3-5 0-5 3-5 0z"/></svg>','相位測量','dashboard/index.html'],['<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg>','延時測量','delay.html'],['<svg viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/></svg>','聲學計算','calc.html'],['<svg viewBox="0 0 24 24"><path d="M8 3v8a4 4 0 0 0 8 0V3M12 15v6"/></svg>','音高測量','tools.html'],['<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="14" r="4"/><circle cx="12" cy="7.5" r="1.4"/></svg>','低音調試','sub.html'],['<svg viewBox="0 0 24 24"><path d="M3 12h3l2-7 4 14 3-10 2 3h4"/></svg>','訊號生成','tools.html'],['<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/></svg>','測量報告','report.html'],['<svg viewBox="0 0 24 24"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>','專業解析','dashboard/index.html'],['<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/></svg>','聲學通訊','guide.html'],['<svg viewBox="0 0 24 24"><path d="M9 18V5l10-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/></svg>','線上合奏','tools.html'],['<svg viewBox="0 0 24 24"><path d="M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2z"/><path d="M12 6v14"/></svg>','聲學文件','guide.html']];
const m=document.createElement("div");m.id="toolsModal";
m.innerHTML=`<div class="toolsBox"><h2>聲學工具集</h2><div class="toolsGrid">${tools.map(t=>`<a href="${base}${t[2]}"><span class="ico">${t[0]}</span><span class="lbl">${t[1]}</span></a>`).join("")}</div><a class="deskBtn" href="https://github.com/tsengmo/rew-room-acoustics/releases/latest"><span>桌面版下載 APK / EXE</span><span class="sub2">電腦專用</span></a><button class="closeTools" onclick="document.getElementById('toolsModal').classList.remove('open')">關閉</button></div>`;
document.body.appendChild(m);
m.addEventListener("click",e=>{if(e.target===m)m.classList.remove("open")});
const h=document.createElement("button");h.id="helpBtn";h.textContent="？ 需要幫助";
h.onclick=()=>location.href=base+"guide.html";document.body.appendChild(h)})();
