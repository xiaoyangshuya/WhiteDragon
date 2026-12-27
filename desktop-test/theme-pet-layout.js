(function createPetLayout(){
 const min=60,max=240
 function width(size,w,h){
  return Math.max(1,Math.min(1.65*size,.44*w,.44*h,w-24,h-24))
 }
 function bounds(w,h,petWidth,petHeight,panelWidth){
  const free=w-petWidth-24
  const reserve=panelWidth>0&&free>=panelWidth+50?panelWidth+20:0
  return {x:Math.max(1,free-reserve),y:Math.max(1,h-petHeight-24)}
 }
 return {min,max,width,bounds}
})()
