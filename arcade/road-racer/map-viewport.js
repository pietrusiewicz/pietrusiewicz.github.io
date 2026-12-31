// Labels keep a fixed size in screen space and flip near viewport edges.
function layoutMarkers(svg){
  const view=svg.viewBox.baseVal,k=view.width/360
  for(const dot of svg.querySelectorAll('#rr-custom-markers circle')){
    const label=dot.nextElementSibling,x=dot.cx.baseVal.value,y=dot.cy.baseVal.value
    const left=x>view.x+view.width-60*k
    dot.setAttribute('r',6*k)
    dot.setAttribute('stroke-width',2*k)
    label.setAttribute('text-anchor',left?'end':'start')
    label.setAttribute('x',x+(left?-9:9)*k)
    label.setAttribute('y',y+(y<view.y+22*k?16:-8)*k)
    label.setAttribute('font-size',11*k)
    label.setAttribute('stroke-width',3*k)
    label.style.display=x<view.x||y<view.y||x>view.x+view.width||y>view.y+view.height?'none':''
  }
}
// SVG coordinates stay in the original projection. Only the camera changes.
function mapViewport(svg,pick){
  const active=new Map()
  let x=0,y=0,z=1,gesture=false
  const screen=(cx,cy)=>new DOMPoint(cx,cy).matrixTransform(svg.getScreenCTM().inverse())
  const clamp=(v,max)=>Math.max(0,Math.min(v,max))
  const button=id=>document.getElementById('rr-'+id)
  function apply(){
    x=clamp(x,360-360/z);y=clamp(y,420-420/z)
    svg.setAttribute('viewBox',[x,y,360/z,420/z].join(' '))
    layoutMarkers(svg)
    const regional=svg.dataset.regional==='yes'
    if(regional)for(const label of svg.querySelectorAll('[data-place]')){
      const dot=svg.querySelector('[data-node="'+label.dataset.place+'"]')
      const left=dot.cx.baseVal.value>260
      label.setAttribute('text-anchor',left?'end':'start')
      label.setAttribute('x',dot.cx.baseVal.value+(left?-4:4)/z)
      label.setAttribute('y',dot.cy.baseVal.value+12/z)
      label.setAttribute('font-size',11/z)
      label.setAttribute('paint-order','stroke')
      label.setAttribute('stroke','#14251c')
      label.setAttribute('stroke-width',3/z)
    }
    button('zoom-reset').textContent=Math.round(z*100)+'%'
    button('zoom-in').disabled=z>=8
    button('zoom-out').disabled=z<=1
    for(const n of svg.querySelectorAll('#rr-custom-nodes circle')){
      n.setAttribute('r',(regional?.82:n.getAttribute('fill')==='#b6d59f'?2.1:1.35)/Math.sqrt(z))
    }
    const bar=button('custom-scale')
    bar.setAttribute('transform','translate('+x+' '+y+') scale('+1/z+')')
    const metres=regional?(z<2?10000:z<4?5000:1000):svg.dataset.corridor==='yes'?(z<2?5000:z<4?2000:1000):(z<2?250:z<4?100:50)
    const path=bar.querySelector('path')
    if(path){
      path.setAttribute('d','M14 400v-5h'+(metres*z*Number(svg.dataset.scale))+'v5')
      bar.querySelector('text').textContent=metres>=1000?(metres/1000)+' km':metres+' m'
    }
  }
  function zoom(f,p={x:x+180/z,y:y+210/z}){
    const ratio=z
    z=Math.max(1,Math.min(8,z*f))
    x=p.x+(x-p.x)*ratio/z;y=p.y+(y-p.y)*ratio/z
  }
  function reset(){
    active.clear();gesture=false;x=y=0;z=1;apply()
  }
  for(const [id,factor] of [['zoom-in',1.5],['zoom-out',1/1.5],['zoom-reset',0]]){
    const el=button(id)
    function activate(){
      if(!factor)return reset()
      zoom(factor);apply()
    }
    // Chromium can suppress the compatibility click immediately after a pinch.
    el.onpointerup=e=>{
      if(e.pointerType==='touch'&&document.elementFromPoint(e.clientX,e.clientY)===el)activate()
    }
    el.onclick=e=>{if(e.pointerType!=='touch'&&!e.sourceCapabilities?.firesTouchEvents)activate()}
  }
  svg.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(Math.exp(-Math.max(-1,Math.min(1,e.deltaY*(e.deltaMode?20:1)/300))),screen(e.clientX,e.clientY))
    apply()
  },{passive:false})
  svg.addEventListener('keydown',e=>{
    const d=42/z
    switch(e.key){
      case '+':case '=':zoom(1.5);break
      case '-':zoom(1/1.5);break
      case '0':case 'Home':reset();break
      case 'ArrowLeft':x-=d;break
      case 'ArrowRight':x+=d;break
      case 'ArrowUp':y-=d;break
      case 'ArrowDown':y+=d;break
      default:return
    }
    e.preventDefault();e.stopPropagation();apply()
  })
  function fingers(){
    const [a,b=a]=active.values()
    return {cx:(a.cx+b.cx)/2,cy:(a.cy+b.cy)/2,gap:Math.hypot(a.cx-b.cx,a.cy-b.cy)}
  }
  svg.addEventListener('pointerdown',e=>{
    if(e.button!==0||active.size>=2)return
    svg.setPointerCapture(e.pointerId)
    gesture=active.size>0
    active.set(e.pointerId,{cx:e.clientX,cy:e.clientY})
  })
  svg.addEventListener('pointermove',e=>{
    const p=active.get(e.pointerId)
    if(!p||(!gesture&&Math.hypot(e.clientX-p.cx,e.clientY-p.cy)<6))return
    gesture=true
    const before=fingers()
    p.cx=e.clientX;p.cy=e.clientY
    const now=fingers(),a=screen(before.cx,before.cy),b=screen(now.cx,now.cy)
    x+=a.x-b.x;y+=a.y-b.y
    if(before.gap>3&&now.gap>3)zoom(now.gap/before.gap,a)
    apply()
  })
  function end(e){
    const a=active.get(e.pointerId)
    if(!a)return
    active.delete(e.pointerId)
    if(!gesture&&e.type==='pointerup'&&Math.hypot(e.clientX-a.cx,e.clientY-a.cy)<6){
      const pt=screen(e.clientX,e.clientY)
      if(pt.x>=0&&pt.y>=0&&pt.x<=360&&pt.y<=420)pick(pt)
    }
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(event,end)
  return reset
}
