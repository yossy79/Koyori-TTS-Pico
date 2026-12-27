// SPDX-License-Identifier: Apache-2.0
// Decode the actual image the visitor sees. No camera, network lookup or navigation.
importScripts('./vendor/jsQR.js');
self.onmessage=({data:{pixels,width,height}})=>{
  const result=self.jsQR(pixels,width,height,{inversionAttempts:'dontInvert'});
  self.postMessage(result?.data??'');
};
