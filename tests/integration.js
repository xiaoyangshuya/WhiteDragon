async function verify(){
 const root=document.querySelector('#wd-settings').shadowRoot
 const pet=root.querySelector('#pet'),canvas=pet.querySelector('canvas')
 const slider=root.querySelector('#size'),widths=[]
 if(slider.value!=='160'||slider.max!=='240')throw Error('saved size '+slider.value)
 for(const scale of [100,160,240,160]){
  slider.value=scale;slider.dispatchEvent(new Event('input'))
  const r=canvas.getBoundingClientRect()
  if(Math.abs(r.width-Math.min(scale*1.65,innerWidth*.44,innerHeight*.44))>2||r.right>innerWidth||r.bottom>innerHeight)throw Error('size or overflow '+JSON.stringify(r))
  widths.push(Math.round(r.width))
 }
 const poses=[],hashes=new Set()
 function check(){
  const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
  let top=canvas.height,bottom=0,h=0
  for(let i=3;i<data.length;i+=4)if(data[i]>128){
   const y=Math.floor(i/(canvas.width*4))
   top=Math.min(top,y);bottom=Math.max(bottom,y)
   h=(Math.imul(h,31)+data[i-3]+i)|0
  }
  if(bottom-top<canvas.height*.65||canvas.getBoundingClientRect().height<60)throw Error('clipped '+pet.dataset.pose)
  poses.push(pet.dataset.pose);hashes.add(h)
 }
 check()
 for(const name of ['试眨眼','试微笑','思考','工作','庆祝','委屈','疑惑','害羞','生气','睡眠']){
  const b=[...root.querySelectorAll('button')].find(x=>x.textContent===name)
  if(!b||b.disabled)throw Error('button '+name)
  b.click();check()
 }
 if(hashes.size!==11)throw Error('distinct '+hashes.size)
 const meter=document.querySelector('#wd-quota').shadowRoot
 ;[...meter.querySelectorAll('button')].find(x=>x.textContent.includes('单轮消耗')).click()
 if(__wdRequest()!=='0/usage')throw Error('request')
 __wdReply(0,fixture)
 await new Promise(resolve=>setTimeout(resolve,100))
 const cards=[...window.panelRoot.querySelectorAll('.taskdetail')]
 if(cards.length!==5)throw Error('cards '+cards.length+' '+window.panelRoot.querySelector('header').textContent)
 const labels=cards.map(c=>c.querySelector('summary small').textContent)
 cards[0].open=true
 const detail=cards[0].textContent
 if(!labels[0].includes('8 个百分点')||!detail.includes('含自动审核')||!detail.includes('缺少紧邻快照的调用'))throw Error('reason '+labels.join(','))
 __wdOff()
 if(document.querySelector("#wd-settings,#wd-quota,#wd-local-style,[data-wd-layer],[data-wd-main],[data-wd-side],[data-wd-opaque]")||globalThis.__wdStatus||globalThis.__wdFrame)throw Error("incomplete restore")
 return 'PASS widths='+widths.join(',')+' '+poses.join(',')+' '+labels.join(' / ')
}
setTimeout(()=>verify().then(result=>document.body.textContent=result).catch(e=>document.body.textContent='FAIL '+e.message),3200)
