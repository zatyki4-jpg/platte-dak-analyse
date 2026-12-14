'use strict';
// Dedicated, short-lived worker. libheif-js 1.23.7 (LGPL), unmodified bundle.
// Sources: https://github.com/catdad-experiments/libheif-js and https://github.com/strukturag/libheif
self.onmessage=async({data:file})=>{
  try {
    importScripts('/vendor/libheif-1.23.7.js');
    const codec=await libheif();
    const images=new codec.HeifDecoder().decode(new Uint8Array(await file.arrayBuffer()));
    const image=images.find(item=>item.is_primary()) || images[0];
    if(!image)throw new Error();
    const w=image.get_width(),h=image.get_height();
    if(w<1 || h<1 || w*h>55000000 || Math.max(w,h)>20000) {
      self.postMessage({error:'resolution'});
      return;
    }
    const pixels=new ImageData(w,h);
    const decoded=await new Promise((resolve,reject)=>{
      image.display(pixels,result=>result?resolve(result):reject(new Error()));
    });
    const scale=Math.min(1,1568/Math.max(w,h));
    const bitmap=await createImageBitmap(decoded,{
      resizeWidth:Math.max(1,Math.round(w*scale)),resizeHeight:Math.max(1,Math.round(h*scale)),resizeQuality:'high'
    });
    self.postMessage({bitmap},[bitmap]);
  } catch {
    self.postMessage({error:'heif'});
  }
};
