// The road follows OSM. Sign graphics and mounting are game illustrations.
function goldapSigns(){
  const parts=sceneryOSM.goldap.map(part=>part.map(([x,y])=>[(x-lon)*111195*Math.cos(lat*Math.PI/180),(lat-y)*111195]))
  const markers=[]
  let prev
  for(let d=0;d<=lengthM;d++){
    const {x,z}=samples[d+40].p
    let inside=false
    for(const part of parts)for(let i=1;i<part.length;i++){
      const [a,b]=part[i-1],[u,v]=part[i]
      if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))inside=!inside
    }
    if(d&&inside!==prev)markers.push({distance:d,label:'Gołdap',exit:!inside,source:'admin',ref:2970193})
    prev=inside
  }
  return markers
}
function generateSigns(){
  const signs=[],plates=new Map()
  function plate(label,turn,exit){
    const key=turn||label+exit
    if(plates.has(key))return plates.get(key)
    const c=document.createElement('canvas'),g=c.getContext('2d')
    const font='600 135px Arial, sans-serif'
    g.font=font
    c.width=turn?384:Math.ceil(g.measureText(label).width+142)
    c.height=turn?384:256
    const w=c.width
    if(turn){
      g.scale(1.5,1.5);g.translate(128,128);g.scale(Math.sign(turn),1)
      g.lineJoin='round';g.lineCap='round'
      g.beginPath();g.moveTo(0,-110);g.lineTo(115,91);g.lineTo(-115,91);g.closePath()
      g.fillStyle='#ffcf21';g.fill();g.lineWidth=18;g.strokeStyle='#c01c21';g.stroke()
      g.strokeStyle='#141817';g.lineWidth=19
      g.beginPath();g.moveTo(-26,56);g.lineTo(-26,33);g.quadraticCurveTo(-26,-6,16,-6);g.stroke()
      g.fillStyle='#141817';g.beginPath();g.moveTo(9,-32);g.lineTo(45,-6);g.lineTo(9,20);g.fill()
    }else{
      g.beginPath();g.roundRect(2,2,w-4,252,25)
      g.fillStyle='#006747';g.fill()
      g.save();g.clip()
      g.beginPath();g.roundRect(14,14,w-28,228,16)
      g.strokeStyle='white';g.lineWidth=9;g.stroke()
      g.font=font;g.textAlign='center';g.fillStyle='white'
      g.fillText(label,w/2,170)
      if(exit){
        g.strokeStyle='#e62532';g.lineWidth=25;g.beginPath()
        g.moveTo(-6,252);g.lineTo(w+6,4);g.stroke()
      }
      g.restore()
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const material=new T.MeshBasicMaterial({map,alphaTest:.45})
    plates.set(key,material)
    return material
  }
  const steel=new T.MeshLambertMaterial({color:0xb1babc})
  const pipe=new T.CylinderGeometry(.055,.062,1,8)
  function mount(distance,rows){
    const {at,yaw}=frame(distance)
    const faces=rows.map(({label,turn,exit})=>{
      const mat=plate(label,turn,exit),h=turn?1.95:1.28
      return {mat,h,w:h*mat.map.image.width/mat.map.image.height}
    })
    const width=Math.max(...faces.map(f=>f.w))
    const pos=at(5.85+width/2)
    if(nearOtherRoad(pos,distance,5+width/2))return
    const group=new T.Group()
    group.position.copy(pos);group.rotation.y=yaw
    let y=1.48
    for(const {mat,w,h} of faces){
      const board=new T.Mesh(new T.PlaneGeometry(w,h),mat)
      board.position.set(0,y+h/2,.095);group.add(board)
      y+=h+.09
    }
    const span=Math.min(...faces.map(f=>f.w))*.32
    for(const x of rows[0].turn?[0]:[-span,span]){
      const post=new T.Mesh(pipe,steel)
      post.scale.y=y-.44;post.position.set(x,post.scale.y/2-.08,0);group.add(post)
    }
    scene.add(group)
    clusters.push({batch:group,center:distance,extent:340})
    signs.push(...rows)
  }
  const markers=crossCountry?(corridorDirection>0?sceneryOSM.localities.map(m=>({...m,distance:localDistance(m.distance)})).filter(m=>m.distance>=0&&m.distance<=lengthM):[]):route.city==='Gołdap'?goldapSigns():[]
  for(const distance of new Set(markers.map(m=>m.distance))){
    mount(distance,markers.filter(m=>m.distance===distance))
  }
  // Signed change in heading over 50 m. The dot with the initial right vector
  // is positive on a right bend. Suppress weaker peaks within the same bend.
  function bendAngle(d){
    const a=frame(d-25),b=frame(d+25)
    return Math.atan2(b.f.dot(a.r),b.f.dot(a.f))
  }
  const candidates=[]
  for(let d=95;d<lengthM-25;d+=5){
    const angle=bendAngle(d)
    if(Math.abs(angle)>.21)candidates.push({d,angle})
  }
  for(const {d,angle} of candidates.sort((a,b)=>Math.abs(b.angle)-Math.abs(a.angle))){
    // Shorten the lead if the approach still curves in the opposite direction.
    const approach=bendAngle(d-53)
    const distance=d-(approach*angle<0&&Math.abs(approach)>.08?40:75)
    if(signs.some(sign=>Math.abs(distance-sign.distance)<(sign.turn?100:43)))continue
    mount(distance,[{distance,label:'',turn:Math.sign(angle),bend:d}])
  }
  return signs
}
