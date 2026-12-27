// SPDX-License-Identifier: Apache-2.0
// Five bytes fit in exactly eight QR alphanumeric characters, including leading zeroes.
export const SIZE=996;
export const DEMO_URL='https://koyori.yosbase.dev/pico/';
export const SHA256='b7c6545191264cb9dbb7c52cd2c662cd1d7acb95df672f7422971034411e37a0';
const invalid=()=>new Error('QRのデータが不完全か、別のモデルです。もう一度読み取ってください。');
export async function verify(bytes) {
  if(bytes.length!==SIZE) throw invalid();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==SHA256)
    throw invalid();
  return bytes;
}
export function encode(bytes) {
  if(bytes.length!==SIZE) throw invalid();
  let result='';
  for(let p=0;p<SIZE;p+=5) {
    let value=0;
    const width=Math.min(5,SIZE-p);
    for(let i=0;i<width;i++) value=value*256+bytes[p+i];
    result+=value.toString(36).toUpperCase().padStart(width===5?8:2,'0');
  }
  return result;
}
export function decode(hash) {
  if(hash.length!==1598||!/^#P1\.[A-Z0-9]+$/i.test(hash)) throw invalid();
  const bytes=new Uint8Array(SIZE);
  for(let i=4,p=0;i<hash.length;i+=8,p+=5) {
    let num=parseInt(hash.slice(i,i+8),36);
    for(let k=Math.min(SIZE,p+5)-1;k>=p;k--) {
      bytes[k]=num%256; num=Math.floor(num/256);
    }
    if(num!==0) throw invalid();
  }
  return bytes;
}
export function shareCode(encoder, base, bytes) {
  const prefix=base+'#P1.', body=encode(bytes);
  const qr=encoder(0,'M');
  qr.addData(prefix,'Byte');
  qr.addData(body,'Alphanumeric');
  qr.make();
  return {qr,url:prefix+body};
}
export function paintCode(canvas,qr,scale=10) {
  const n=qr.getModuleCount();
  canvas.width=canvas.height=(n+8)*scale;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#000';
  for(let i=0;i<n;i++) for(let j=0;j<n;j++) if(qr.isDark(i,j))
    ctx.fillRect((j+4)*scale,(i+4)*scale,scale,scale);
}
