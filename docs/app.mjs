// SPDX-License-Identifier: Apache-2.0
import {verify,decode,shareCode,paintCode} from './transport.mjs';

const $=s=>document.querySelector(s);
const field=$('#text'), status=$('#status'), play=$('#play'), seek=$('#seek'), wave=$('#wave');
const audio=new Audio();
audio.preload='auto';
let model, worker, timer, href, peaks, duration=0, animation, link;
const time=t=>'0:'+String(Math.floor(t)).padStart(2,'0');

function setStatus(text,kind='') {
  status.textContent=text;
  status.className=kind;
}
function fail(message) {
  $('#error').textContent=message;
  $('#error').hidden=false;
  setStatus('要確認','bad');
}
function draw() {
  const w=wave.clientWidth, h=wave.clientHeight, ratio=Math.min(devicePixelRatio,3);
  if(!w || !h) return;
  wave.width=w*ratio; wave.height=h*ratio;
  const ctx=wave.getContext('2d');
  ctx.scale(ratio,ratio);
  const n=Math.max(1,Math.floor(w/5)), t=+seek.value, count=peaks?.length??0;
  ctx.lineWidth=2.9; ctx.lineCap='round';
  for(let i=0;i<n;i++) {
    const a=Math.floor(i*count/n), b=Math.floor((i+1)*count/n);
    let peak=0;
    if(peaks) for(let j=a;j<b;j++) peak=Math.max(peak,peaks[j]);
    const x=(i+.5)*w/n, y=(h-4)*peak**.66/2;
    ctx.strokeStyle=i<t*n?'#6840ea':peaks?'#ae9af8':'#dedcea';
    ctx.beginPath(); ctx.moveTo(x,h/2-y); ctx.lineTo(x,h/2+y+.05); ctx.stroke();
  }
  $('#time').textContent=time(t*duration)+' / '+time(duration);
  seek.setAttribute('aria-valuetext',(duration*t).toFixed(1)+'秒');
}
new ResizeObserver(draw).observe(wave);

function showProgress(){
  seek.value=duration ? audio.currentTime/duration : 0;
  draw();
  if(!audio.paused) animation=requestAnimationFrame(showProgress);
}
function showPlayback(playing) {
  $('#playmark').setAttribute('d',playing?'M5 4h5v16H5zm9 0h5v16h-5z':'M5 4Q5 2 7 3L21 11Q23 12 21 13L7 21Q5 22 5 20Z');
  $('#play span').textContent=playing?'一時停止':audio.currentTime>0&&!audio.ended?'続きを再生':'再生する';
  cancelAnimationFrame(animation);
  showProgress();
}
audio.onplay=()=>showPlayback(true);
audio.onpause=audio.onended=()=>showPlayback(false);
play.onclick=async()=>{
  if(!audio.paused) { audio.pause(); return; }
  try {
    if(audio.ended || +seek.value>=1) audio.currentTime=0;
    await audio.play();
  } catch(e) {
    if(e.name!=='AbortError') fail('再生できませんでした。WAVを保存してお試しください。');
  }
};
seek.oninput=()=>{
  if(Number.isFinite(audio.duration)) audio.currentTime=duration*seek.value;
  draw();
};
audio.onseeked=()=>{ if(audio.paused) showPlayback(false); };

function download(url,name) {
  const a=document.createElement('a');
  a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();
}
$('#wav').onclick=()=>download(href,'koyori-pico.wav');
$('#png').onclick=()=>$('#qr').toBlob(blob=>{
  const url=URL.createObjectURL(blob);
  download(url,'koyori-pico-996B.png');
  setTimeout(()=>URL.revokeObjectURL(url),30000);
});
$('#copy').onclick=async()=>{
  try {
    await navigator.clipboard.writeText(link);
    $('#copy span').textContent='コピー済み';
    setTimeout(()=>$('#copy span').textContent='リンクをコピー',2200);
  } catch {
    window.prompt('モデル入りリンクをコピーしてください',link);
  }
};
for(const button of document.querySelectorAll('[data-open]'))
  button.onclick=()=>document.getElementById(button.dataset.open).showModal();
for(const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click',e=>{
    const box=dialog.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom) dialog.close();
  });
}
const buttons=document.querySelectorAll('[data-text]');
for(const button of buttons)
  button.onclick=()=>{field.value=button.dataset.text; update(0);};

function update(delay=300) {
  $('#count').textContent=field.value.length;
  for(const button of buttons) button.setAttribute('aria-pressed',String(field.value===button.dataset.text));
  if(!model) return;
  clearTimeout(timer); worker?.terminate(); worker=null;
  audio.pause();
  if(href) {
    audio.removeAttribute('src'); audio.load(); URL.revokeObjectURL(href); href=null;
  }
  play.disabled=seek.disabled=$('#wav').disabled=true;
  duration=0; peaks=null; seek.value=0;
  showPlayback(false);
  $('#error').hidden=true;
  if(!field.value.trim()) return setStatus('入力待ち');
  setStatus('音声を合成中');
  timer=setTimeout(()=>{
    const job=worker=new Worker('./worker.mjs',{type:'module'});
    job.onerror=()=>{ if(job===worker) fail('合成処理を起動できませんでした。新しいブラウザーで開いてください。'); };
    job.onmessage=({data})=>{
      if(job!==worker) return;
      job.terminate();
      if(data.error) return fail(data.error);
      const {pcm,file}=data;
      duration=pcm.length/new DataView(file.buffer).getUint32(24,true);
      peaks=new Float32Array(1200);
      for(let i=0;i<pcm.length;i++) {
        const k=Math.floor(i*peaks.length/pcm.length);
        peaks[k]=Math.max(peaks[k],Math.abs(pcm[i]));
      }
      href=URL.createObjectURL(new Blob([file],{type:'audio/wav'}));
      audio.src=href;
      play.disabled=seek.disabled=$('#wav').disabled=false;
      setStatus('再生できます','ready');
      draw();
    };
    job.postMessage({bytes:model,text:field.value});
  },delay);
}
field.oninput=e=>update(e.isComposing?750:300);
field.oncompositionend=()=>update();
update();

async function loadImage() {
  const img=new Image();
  img.src='./model.png';
  const script=document.createElement('script');
  script.src='./vendor/jsQR.js';
  const ready=new Promise((resolve,reject)=>{
    script.onload=resolve; script.onerror=reject; document.head.append(script);
  });
  await Promise.all([img.decode(),ready]);
  const canvas=document.createElement('canvas');
  const w=canvas.width=img.naturalWidth,h=canvas.height=img.naturalHeight;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(img,0,0);
  const code=window.jsQR(ctx.getImageData(0,0,w,h).data,w,h,{inversionAttempts:'dontInvert'});
  if(!code) throw Error('モデル画像を読み取れませんでした。');
  return Uint8Array.from(code.binaryData);
}
async function start() {
  if(!crypto.subtle) throw Error('モデルの確認にはHTTPSまたはlocalhostが必要です。');
  const hash=location.hash;
  model=await verify(hash?decode(hash):await loadImage());
  update(0);
  if(hash) {
    $('#send-title').lastChild.textContent='別の端末で試す';
    $('#qr-info').textContent='リンクから996バイトを復元しました。';
  } else $('#qr-info').textContent='読み取りにくいときはQRをタップして拡大';
  try {
    const base=location.origin+location.pathname;
    const {qr,url}=shareCode(window.qrcode,base,model);
    link=url;
    for(const [id,scale] of [['#qr',10],['#full',10]]) paintCode($(id),qr,scale);
    $('#large').disabled=$('#copy').disabled=$('#png').disabled=false;
    if(['localhost','127.0.0.1','[::1]'].includes(location.hostname))
      $('#qr-info').textContent='ローカル確認用です。公開先でQRを保存してください。';
  } catch {
    $('#qr-info').textContent='QRを作成できませんでした。短い公開URLでお試しください。';
  }
}
window.addEventListener('hashchange',()=>location.reload());
document.addEventListener('DOMContentLoaded',()=>start().catch(e=>{
  setStatus('読込エラー','bad');
  $('#fatal span').textContent=e.message||'モデルを読み込めませんでした。';
  $('#fatal').hidden=false;
}));
