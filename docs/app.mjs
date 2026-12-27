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

// Without a model link, only display the public QR. Decode its pixels on request.
const scan=$('#scan'), qrCanvas=$('#qr');
function showQR() {
  const full=$('#full');
  full.width=qrCanvas.width; full.height=qrCanvas.height;
  full.getContext('2d').drawImage(qrCanvas,0,0);
  $('#large').disabled=$('#png').disabled=false;
  $('#qr-info').textContent='読み取りにくいときはQRをタップして拡大';
}
async function displayPoster() {
  const image=new Image();
  image.src='./koyori-pico-996B.png';
  try { await image.decode(); }
  catch { throw Error('QR画像を表示できませんでした。ページを開き直してください。'); }
  qrCanvas.width=image.naturalWidth; qrCanvas.height=image.naturalHeight;
  qrCanvas.getContext('2d').drawImage(image,0,0);
  showQR();
  scan.disabled=false;
}
async function readScreen() {
  const {width,height}=qrCanvas;
  const pixels=qrCanvas.getContext('2d').getImageData(0,0,width,height).data;
  const reader=new Worker('./scan.js');
  try {
    const value=await new Promise((resolve,reject)=>{
      reader.onmessage=e=>resolve(e.data);
      reader.onerror=()=>reject(Error('QRの読み取りを開始できませんでした。もう一度お試しください。'));
      reader.postMessage({pixels,width,height},[pixels.buffer]);
    });
    if(!value) throw Error('画面のQRを読み取れませんでした。ページを開き直してください。');
    // Only extract the model. Never follow a URL supplied by the image.
    return new URL(value).hash;
  } finally {
    reader.terminate();
  }
}
async function activate(hash,fromScreen) {
  model=await verify(decode(hash));
  $('#standby').hidden=$('#load-actions').hidden=true;
  $('.player').hidden=$('#audio-actions').hidden=false;
  $('#intro-text').textContent='かなを入力すると、ブラウザーの中でこよりが話します。';
  $('#model-note').classList.add('loaded');
  $('#model-note').textContent=(fromScreen?'画面のQR':'リンク')+'から'+model.length+'バイトを復元しました。';
  $('#send-title span').textContent='別の端末で試す';
  update(0);
  try {
    const base=location.origin+location.pathname;
    const {qr,url}=shareCode(window.qrcode,base,model);
    link=url;
    paintCode(qrCanvas,qr);
    showQR();
    $('#copy').hidden=$('#copy').disabled=false;
    if(['localhost','127.0.0.1','[::1]'].includes(location.hostname))
      $('#qr-info').textContent='ローカル確認用です。公開先でQRを保存してください。';
  } catch {
    $('#qr-info').textContent='共有用QRを作成できませんでした。短い公開URLでお試しください。';
  }
}
function showError(e) {
  setStatus('読込エラー','bad');
  if(location.hash) $('#scan span').textContent='モデルを読み込めませんでした';
  $('#fatal span').textContent=e.message||'モデルを読み込めませんでした。';
  $('#fatal').hidden=false;
}
scan.onclick=async()=>{
  if(scan.disabled||model) return;
  scan.disabled=true;
  $('#fatal').hidden=true;
  $('#scan span').textContent='QRを読み取り中…';
  setStatus('QRを読み取り中');
  $('.qr').classList.add('scanning');
  try {
    await activate(await readScreen(),true);
  } catch(e) {
    showError(e);
    $('#scan span').textContent='この画面のQRを読み込む';
    scan.disabled=false;
  } finally {
    $('.qr').classList.remove('scanning');
  }
};
$('#how').onclick=()=>{
  $('#about').focus({preventScroll:true});
  $('#about').scrollIntoView({block:'start'});
};
async function start() {
  if(!crypto.subtle) throw Error('モデルの確認にはHTTPSまたはlocalhostが必要です。');
  if(!location.hash) return displayPoster();
  setStatus('モデルを確認中');
  $('#scan span').textContent='モデルを確認中…';
  await activate(location.hash,false);
}
window.addEventListener('hashchange',()=>location.reload());
document.addEventListener('DOMContentLoaded',()=>start().catch(showError));
