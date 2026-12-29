// Ambient motion belongs to the lake, not to the whole illustration.
// Reflections reuse the actual illustrated shoreline, not random marks.
// One static, faded mirror per land section; the live height-field remains above it.
export function addShoreReflections(svg,water,make){
  const defs=svg.querySelector("defs");
  if(!defs)return;
  const shore=svg.querySelector(".shore");
  const direct=[...svg.children].filter(n=>n.getAttribute("data-reflection-role")==="distant-bank");
  const mode=svg.getAttribute("data-scene-layout");
  const role=n=>n.getAttribute("data-reflection-role");
  const segments=[];
  const add=(axis,depth,nodes)=>{if(nodes.length)segments.push({axis:Math.max(252,axis),depth,nodes});};
  if(mode==="segmented"&&shore){
    // SVG explicitly identifies each segment's waterline and foreground boundary.
    let axis=252,depth=65,nodes=[];
    for(const node of shore.children){
      if(role(node)==="foreground-boundary")break;
      if(role(node)==="segment-start"){
        add(axis,depth,nodes);nodes=[];
        const b=node.getBBox();
        axis=Math.max(252,b.y+b.height);
        depth=Math.min(122,Math.max(48,b.height*.66+16));
      }
      if(["segment-start","segment-shape"].includes(role(node)))nodes.push(node);
    }
    add(axis,depth,nodes);
  }else if(mode==="panorama"){
    const panorama=svg.querySelector('[data-reflection-role="panorama-shore"]');
    add(260,62,[...direct,...(panorama?[panorama]:[])]);
  }else if(mode==="island"&&shore){
    add(252,55,direct);
    const island=[...shore.children].filter(n=>role(n)==="island");
    shore.querySelector('[data-reflection-role="legacy-reflection"]')?.remove();
    add(288,105,island);
  }else if(mode==="wooded"&&shore){
    const woods=[...shore.children].filter(n=>role(n)==="woods-far");
    add(252,78,[...direct,...woods]);
    const near=[...shore.children].filter(n=>role(n)==="woods-near");
    if(near.length)add(325,110,near);
  }else add(252,60,direct);

  const filter=make("filter",{id:"shore-reflect-soft",x:"-4%",y:"-8%",width:"108%",height:"116%","color-interpolation-filters":"sRGB"});
  filter.append(make("feGaussianBlur",{in:"SourceAlpha",stdDeviation:".85 .65",result:"silhouette"}),
    make("feFlood",{"flood-color":"#392b29",style:"flood-color:var(--lake-shore-reflection-color,#392b29)",result:"tint"}),
    make("feComposite",{in:"tint",in2:"silhouette",operator:"in"}));
  defs.append(filter);
  const layer=make("g",{class:"shore-reflections","pointer-events":"none","aria-hidden":"true"});
  let index=0;
  let shapeCount=0;
  segments.forEach(({axis,depth,nodes},i)=>{
    const fadeId="shore-reflect-fade-"+i,maskId="shore-reflect-mask-"+i;
    const fade=make("linearGradient",{id:fadeId,gradientUnits:"userSpaceOnUse",x1:"0",y1:axis-2,x2:"0",y2:axis+depth});
    for(const [offset,opacity] of [["0%",".42"],["35%",".34"],["72%",".13"],["100%","0"]]){
      fade.append(make("stop",{offset,"stop-color":"#fff","stop-opacity":opacity}));
    }
    const mask=make("mask",{id:maskId,maskUnits:"userSpaceOnUse",maskContentUnits:"userSpaceOnUse",x:"0",y:axis-2,width:"1600",height:depth+2});
    mask.append(make("rect",{x:"0",y:axis-2,width:"1600",height:depth+2,fill:"url(#"+fadeId+")"}));
    defs.append(fade,mask);
    const section=make("g",{mask:"url(#"+maskId+")"});
    const soft=make("g",{filter:"url(#shore-reflect-soft)"});
    const mirror=make("g",{transform:"translate(0 "+(axis*1.67)+") scale(1 -.67)"});
    // Limit reflected tree instances. Land shapes and silhouettes remain
    // geometrically tied to the scene and never animate independently.
    const isTree=n=>n.getAttribute("data-reflection-sampling")==="thinnable";
    const treeCount=nodes.filter(isTree).length;
    const stride=Math.max(1,Math.ceil(treeCount/64));let treeNo=0;
    for(const node of nodes){
      if(isTree(node)&&treeNo++%stride!==0)continue;
      if(!node.id)node.id="shore-reflect-src-"+index++;
      mirror.append(make("use",{href:"#"+node.id,"pointer-events":"none"}));
      shapeCount++;
    }
    soft.append(mirror);section.append(soft);layer.append(section);
  });
  layer.dataset.sections=String(segments.length);
  layer.dataset.shapes=String(shapeCount);
  water.append(layer);
}

