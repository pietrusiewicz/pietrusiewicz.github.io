// Mapzen Terrain Tiles, EPSG:3857 Terrarium. One bounded mosaic per online drive.
// All coordinates stay relative to the FIRST graph node, even after rolling eviction.
(function(){
 'use strict'
 const rad=Math.PI/180, size=256, step=40, near=2400, extent=6600
 async function read(z,x,y,signal){
  const n=2**z
  const url='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+z+'/'+((x+n)%n)+'/'+y+'.png'
  const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'force-cache'})
  if(!response.ok||response.headers.get('Content-Type')!=='image/png')throw Error('DEM HTTP')
  const blob=await response.blob()
  if(blob.size>524288)throw Error('DEM size')
  const image=await createImageBitmap(blob,{colorSpaceConversion:'none'})
  try{
   if(image.width!==size||image.height!==size)throw Error('DEM dimensions')
   const c=document.createElement('canvas');c.width=c.height=size
   const ctx=c.getContext('2d');ctx.drawImage(image,0,0)
   return ctx.getImageData(0,0,size,size).data
  }finally{image.close()}
 }
 async function load([,,lon,lat]){
  if(Math.abs(lat)>84.8)throw Error('Outside DEM coverage')
  const cos=Math.cos(lat*rad),zoom=Math.floor(Math.log2(40075017*cos/14500)),n=2**zoom
  const u=x=>((lon+x/(111195*cos))/360+.5)*n
  const v=z=>(1-Math.asinh(Math.tan((lat-z/111195)*rad))/Math.PI)*n/2
  const left=Math.round(u(0))-1,top=Math.round(v(0))-1
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),4500)
  try{
   const tiles=await Promise.all([0,1,2,3].map(i=>read(zoom,left+i%2,top+(i>>1),abort.signal)))
   function pixel(i,j){
    const rgba=tiles[(i>>8)+2*(j>>8)],k=4*((i&255)+256*(j&255))
    if(rgba[k+3]!==255)throw Error('Missing DEM')
    return rgba[k]*256+rgba[k+1]+rgba[k+2]/256-32768
   }
   function elevation(x,z){
    const px=(u(x)-left)*size-.5,py=(v(z)-top)*size-.5
    if(px<0||py<0||px>=511||py>=511)throw Error('Outside mosaic')
    const i=Math.floor(px),j=Math.floor(py),a=px-i,b=py-j
    return (pixel(i,j)*(1-a)+pixel(i+1,j)*a)*(1-b)+(pixel(i,j+1)*(1-a)+pixel(i+1,j+1)*a)*b
   }
   const datum=elevation(0,0),axis=[]
   // Shared vertices at both LOD transitions prevent cracks on the horizon.
   for(let x=-extent;x<=extent;x+=x< -near||x>=near?100:step)axis.push(x)
   const values=[],positions=[],indices=[],uv=[],colors=[],width=axis.length
   let min=Infinity,max=-Infinity
   for(let j=0;j<width;j++)for(let i=0;i<width;i++){
    const x=axis[i],z=axis[j],h=elevation(x,z),k=j*width+i
    min=Math.min(min,h);max=Math.max(max,h)
    if(Math.abs(x)<=near&&Math.abs(z)<=near)values.push(h-datum)
    positions.push(x,h-datum-.065,z);uv.push(x/9,z/9)
    if(i&&j)indices.push(k-width-1,k-1,k-width,k-1,k,k-width)
   }
   const count=near*2/step+1
   const grid=TerrainGrid.create({x0:-near,z0:-near,nx:count,nz:count,step,values})
   const geometry=new THREE.BufferGeometry()
   geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
   geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
   geometry.setIndex(indices);geometry.computeVertexNormals()
   const normals=geometry.attributes.normal
   for(let i=0;i<normals.count;i++){
    const h=positions[i*3+1]+datum,slope=1-normals.getY(i)
    const rock=THREE.MathUtils.smoothstep(slope,.045,.25)
    const shade=.78+.38*normals.getX(i)+.21*normals.getZ(i)
    const tint=new THREE.Color(0x60834a).lerp(new THREE.Color(0x948b80),rock)
    tint.lerp(new THREE.Color(0x395d49),.46*THREE.MathUtils.smoothstep(h-datum,30,450)*(1-rock))
    tint.multiplyScalar(shade)
    colors.push(tint.r,tint.g,tint.b)
   }
   geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
   function mount(scene,camera){
    camera.far=12500;camera.near=.32;camera.updateProjectionMatrix()
    scene.background.setHex(0xb5d8ed)
    // Keep near scenery culling unchanged. Distance haze for terrain uses world metres.
    scene.fog.color.copy(scene.background)
    const material=new THREE.MeshBasicMaterial({vertexColors:true,fog:false})
    material.onBeforeCompile=shader=>{
     shader.vertexShader='varying float rangeM;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nrangeM=length(mvPosition.xyz);')
     shader.fragmentShader='varying float rangeM;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight=mix(outgoingLight,vec3(.39,.58,.76),.67*smoothstep(220.,6900.,rangeM));
      #include <opaque_fragment>`)
    }
    scene.add(new THREE.Mesh(geometry,material))
   }
   return {grid,mount,min,max,datum,zoom,metresPerPixel:40075017*cos/(n*size)}
  }finally{clearTimeout(timer);abort.abort()}
 }
 window.OnlineTerrain={load}
})()
