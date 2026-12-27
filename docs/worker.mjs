// SPDX-License-Identifier: Apache-2.0
import {synthesize,wav} from './engine.mjs';
self.onmessage=({data:{bytes,text}})=>{
  try {
    const pcm=synthesize(bytes,text);
    const file=wav(pcm);
    self.postMessage({file,pcm},[file.buffer,pcm.buffer]);
  } catch(e) {
    self.postMessage({error:e.message});
  }
};
