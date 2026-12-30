function generateSigns(){
  // Original game signage. Positions and symbols are illustrative, not OSM signs.
  const signs=[],plates=new Map()
  function plate(label,turn){
    const key=turn||label
    if(plates.has(key))return plates.get(key)
    const c=document.createElement('canvas')
    c.width=turn?256:768;c.height=256
    const g=c.getContext('2d')
    if(turn){
      g.translate(128,128);g.scale(Math.sign(turn),1)
      g.lineJoin='round';g.lineCap='round'
      g.beginPath();g.moveTo(0,-112);g.lineTo(112,92);g.lineTo(-112,92);g.closePath()
      g.fillStyle='#ffcf50';g.fill();g.lineWidth=17;g.strokeStyle='#bc3523';g.stroke()
      g.strokeStyle='#192628';g.lineWidth=16
      g.beginPath();g.moveTo(-26,61);g.quadraticCurveTo(-30,-4,20,-4)
      g.moveTo(0,-26);g.lineTo(24,-4);g.lineTo(4,17);g.stroke()
    }else{
      g.fillStyle='#105a48';g.fillRect(0,0,768,256)
      g.strokeStyle='#fff5dd';g.lineWidth=10;g.strokeRect(12,12,744,232)
      g.font='bold 114px system-ui';g.textAlign='center';g.textBaseline='middle'
      g.fillStyle='#fff5dd';g.fillText(label,384,123,685)
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
    const material=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.4})
    plates.set(key,material)
    return material
  }
  function placeSign(distance,label,turn=0,bend=null){
    const {at,yaw}=frame(distance)
    const w=turn?2.45:5.7,h=turn?2.45:1.9
    const pos=at(5.58+w/2,2.52)
    if(nearOtherRoad(pos,distance,5+w/2))return
    const group=new T.Group()
    group.position.copy(pos);group.rotation.y=yaw
    const board=new T.Mesh(new T.PlaneGeometry(w,h),plate(label,turn))
    group.add(board)
    for(const x of turn?[0]:[-1.85,1.85]){
      const post=mesh(shapes.box,{color:0xbfc4bd},group)
      post.scale.set(.12,2.65,.12);post.position.set(x,-1.3,-.08)
    }
    scene.add(group)
    clusters.push({batch:group,center:distance,extent:340})
    signs.push({distance,label,turn,bend})
  }
  if(!route.custom){
    placeSign(46,route.city)
    if(crossCountry){
      for(let d=270;d<lengthM-650;d+=4000)placeSign(d,'Giżycko ↑')
      placeSign(lengthM-235,'Giżycko')
    }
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
    placeSign(distance,'',Math.sign(angle),d)
  }
  return signs
}
