(function createSprites(imgs,isDisposed){
 async function loadPoses(sprite){
   const idle=document.createElement('canvas')
   idle.width=sprite.width;idle.height=sprite.height
   idle.getContext('2d').drawImage(sprite,0,0)
   const pose=async(src,smile)=>{
     const img=new Image()
     await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=src})
     const c=document.createElement('canvas')
     c.width=idle.width;c.height=idle.height
     const ctx=c.getContext('2d')
     ctx.drawImage(idle,0,0)
     ctx.imageSmoothingQuality='high'
     ctx.scale(c.width/1254,c.height/1254);ctx.translate(480,330)
     const shape='M10 53 L82 46 L129 83 L122 128 L24 134 Z M174 25 L246 12 L299 28 L277 106 L193 105 L173 84 Z'
     ctx.clip(new Path2D(shape+(smile?' M133 133 H186 V161 H133 Z':'')))
     ctx.drawImage(img,0,0)
     return c
   }
   const [sleep,happy]=await Promise.all([pose(imgs[4],false),pose(imgs[5],true)])
   if(isDisposed())return
   const images={"think":imgs[6],"work":imgs[7],"celebrate":imgs[8],"sad":imgs[9],"puzzle":imgs[10],"shy":imgs[11],"angry":imgs[12],"nap":imgs[13]}
   const poses={idle,sleep,happy}
   for(const [k,url] of Object.entries(images)){
     if(isDisposed())return
     const c=document.createElement('canvas')
     try{await renderPet(c,url);if(isDisposed())return;poses[k]=c}catch{}
   }
   return poses
 }
async function renderPet(c,url){
 const img=new Image(); await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=url});
 const w=c.width=img.width,h=c.height=img.height,ctx=c.getContext('2d');
 ctx.drawImage(img,0,0);const frame=ctx.getImageData(0,0,w,h),a=frame.data;
 if(a[3]!==0){
 const q=new Int32Array(w*h);let end=0;
 function visit(p){const k=p*4;if(!a[k+3])return;
 const r=a[k],g=a[k+1],b=a[k+2];
 if(Math.min(r,g,b)>216 && Math.max(r,g,b)-Math.min(r,g,b)<9){a[k+3]=0;q[end++]=p}}
 for(let x=0;x<w;x++){visit(x);visit(w*(h-1)+x)}
 for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}
 for(let j=0;j<end;j++){let p=q[j];visit(p-1);visit(p+1);visit(p-w);visit(p+w)}
 ctx.putImageData(frame,0,0);
 }
 const small=document.createElement('canvas');small.width=Math.min(w,512);small.height=Math.round(h*small.width/w);
 const sc=small.getContext('2d');sc.imageSmoothingQuality='high';sc.drawImage(c,0,0,small.width,small.height);
 c.width=small.width;c.height=small.height;ctx.drawImage(small,0,0)
}

 return {drawPet:sprite=>renderPet(sprite,imgs[14]),loadPoses}
})
