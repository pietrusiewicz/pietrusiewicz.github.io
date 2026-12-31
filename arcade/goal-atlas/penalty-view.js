// Original low-poly stadium. Project the same world coordinates used by the shot model.
function penaltyView(canvas) {
  const M=PenaltyModel, mainCtx=canvas.getContext("2d");
  let ctx=mainCtx;
  const scenery=document.createElement("canvas"), supportLayer=document.createElement("canvas");
  let supportCache=null, reducedResolution=false;
  // Reuse a single visual gait state per player. Measured positions, not held
  // keys or animation wall-clock, determine phase. Shot/ball state is untouched.
  const motion=()=>({gait:ArcadeGait.create(),valid:false,x:0,z:0,now:0});
  const strikerMotion=motion(),actorMotions={4:motion(),7:motion(),10:motion()};
  function measure(tracker,x,z,now,active=true){
    const dt=tracker.valid?now-tracker.now:0,dx=tracker.valid&&active?x-tracker.x:0,dz=tracker.valid&&active?z-tracker.z:0;
    if(dt<0||dt>.25||Math.hypot(dx,dz)>Math.max(.5,dt*15))ArcadeGait.reset(tracker.gait);
    else ArcadeGait.advance(tracker.gait,dx,dz,dt);
    tracker.valid=true;tracker.x=x;tracker.z=z;tracker.now=now;return tracker.gait;
  }
  function resetMotion(){for(const tracker of [strikerMotion,...Object.values(actorMotions)]){tracker.valid=false;ArcadeGait.reset(tracker.gait);}}
  let w,h,mid,base,unit,near,eye,horizon,camera,ratio,cameraX=0,cameraZ=0,layout={kind:"penalty",origin:{x:0,z:0}};
  const scale = z => near*camera/(camera+z-cameraZ);
  const project = ([x,y,z]) => [mid+(x-cameraX)*scale(z), horizon+(eye-y)*scale(z)];
  function poly(color,...points) {
    ctx.fillStyle=color;
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fill();
  }
  function face(color,...points) { poly(color,...points.map(project)); }
  function rect(color,x,y,a,b) { ctx.fillStyle=color; ctx.fillRect(x,y,a,b); }
  function line(color,width,...points) {
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x,y);
    ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
  }
  function bar(color,width,...points) {
    // Clip each world-space segment at the near plane before projection.
    // In a close-range chance some penalty-box corners are behind the camera.
    const limit=cameraZ-camera+.25, clip=(a,b)=>{const t=(limit-a[2])/(b[2]-a[2]);return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,limit];};
    if(points.every(p=>p[2]>=limit)){line(color,width,...points.map(project));return;}
    for(let i=1;i<points.length;i++){
      let a=points[i-1],b=points[i];
      if(a[2]<limit&&b[2]<limit)continue;
      if(a[2]<limit)a=clip(a,b);
      else if(b[2]<limit)b=clip(b,a);
      line(color,width,project(a),project(b));
    }
  }
  const rings=new Map();
  function ring(color,x,y,r,n=10) {
    // Cache unit-ring vertices; joints reuse the same few polygon sizes.
    let vertices=rings.get(n);
    if(!vertices){vertices=Array.from({length:n},(_,i)=>[Math.sin(2*Math.PI*i/n),-Math.cos(2*Math.PI*i/n)]);rings.set(n,vertices);}
    ctx.fillStyle=color;ctx.beginPath();
    for(const [a,b] of vertices)ctx.lineTo(x+r*a,y+r*b);
    ctx.closePath();ctx.fill();
  }
  const simpleSelected=GoalAtlasStadium.controls(canvas);
  let simple=false, reducedActors=false, currentClub=null, ground=null, dirty=true;
  let options=[];
  function stands() {
    const deck=project([0,0,16])[1];
    GoalAtlasStadium.backdrop({ctx,w,h,deck,unit,rect,poly,line,ring},ground,simple);
    rect(simple?"#24794f":"#187849",0,deck,w,h-deck);
    for(let z=15;z>=-7;z-=2) {
      if(z-cameraZ<=-camera) break;
      const y=project([0,0,z])[1];
      const stripe=z%4===3||z%4===-1;
      rect(simple?(stripe?"#278155":"#24794f"):(stripe?"#208951":"#177a49"),0,y,w,h-y);
    }
    bar("#daf1cf",2,[-60,0,11],[60,0,11]);
    bar("#dbf5ce",2.5,[-9.16,0,11],[-9.16,0,5.5],[9.16,0,5.5],[9.16,0,11]);
    if(layout.kind==="open")bar("#dbf5ce",2.5,[-20.16,0,11],[-20.16,0,-5.5],[20.16,0,-5.5],[20.16,0,11]);
    face(simple?"#163949cf":"#0b3e4088",[-3.66,0,11],[3.66,0,11],[3.66,2.44,11],[-3.66,2.44,11]);
    const net=simple?"#bed8d044":"#d4f1ef77";
    const spacing=simple?3:1;
    for(let i=0;i<=36;i+=spacing){
      const x=7.32*(i/36-.5);
      bar(net,.8,[x,0,12.4],[x,2.44,12.4],[x,2.44,11]);
    }
    for(let j=0;j<=12;j+=spacing){
      const y=2.44*j/12;
      bar(net,.8,[-3.66,y,11],[-3.66,y,12.4],[3.66,y,12.4],[3.66,y,11]);
    }
    const posts=[[-3.66,0,11],[-3.66,2.44,11],[3.66,2.44,11],[3.66,0,11]];
    ctx.lineJoin="miter";
    bar("#9eb7bc",unit*.15,...posts);
    bar("#fffef2",unit*.095,...posts);
    ctx.lineJoin="round";
    const [x,y]=project([0,0,0]);
    rect("#fffce1",x-near*.095,y,near*.19,near*.027);
  }
  function resize(nextLayout=layout) {
    resetMotion();layout=nextLayout;options=M.passOptions(layout);cameraX=layout.origin.x*.55;cameraZ=layout.origin.z;
    w=canvas.clientWidth; h=canvas.clientHeight;
    setResolution(reducedResolution);
    mid=w/2; base=h*.456; unit=Math.min(w*.103,h*.087);
    near=Math.min(h*.155,w*.29);
    if(layout.kind==="open"){cameraX=0;near=Math.min(near,w*.080);unit=Math.min(unit,near*.57);}
    camera=(11-cameraZ)*unit/(near-unit);
    eye=(h*.685-base)/(near-unit);
    horizon=base-eye*unit;
    dirty=true;
  }
  function setResolution(reduced) {
    reducedResolution=reduced;
    const next=Math.min(reduced?1:2,devicePixelRatio);
    if(ratio===next && canvas.width===Math.floor(w*next) && canvas.height===Math.floor(h*next))return;
    ratio=next;canvas.width=w*ratio;canvas.height=h*ratio;
    mainCtx.setTransform(ratio,0,0,ratio,0,0);
    dirty=true;supportCache=null;
  }
  function prepareScenery(club) {
    if(currentClub!==club){
      currentClub=club;
      ground=GoalAtlasStadium.profile(club);
      dirty=true;
    }
    const selected=simpleSelected();
    if(!dirty && simple===selected)return;
    simple=selected;
    dirty=false;
    ctx.save();
    stands();
    ctx.restore();
    scenery.width=canvas.width; scenery.height=canvas.height;
    scenery.getContext("2d").drawImage(canvas,0,0);
    supportCache=null;
  }
  function shadow(x,z,r) {
    const [a,b]=project([x,0,z]),s=scale(z)*r;
    poly("#062c3166",[a-s,b],[a-s*.65,b-s*.22],[a+s,b-s*.12],[a+s*1.35,b+s*.13],[a,b+s*.28]);
  }
  // Faceted, tapered limb segments with a lit face and a shaded face.
  function limb(a,b,r,t,color) {
    const [x,y]=project(a),[u,v]=project(b);
    const len=Math.hypot(u-x,v-y)||1, nx=(v-y)/len, ny=(x-u)/len;
    r*=scale(a[2]); t*=scale(b[2]);
    const p=f=>[x+nx*r*f,y+ny*r*f], q=f=>[u+nx*t*f,v+ny*t*f];
    poly(color,p(-1),p(1),q(1),q(-1));
    if(simple||reducedActors)return;
    poly("#04172a55",p(-1),p(-.36),q(.26),q(-1));
    poly("#fff4d329",p(.3),p(1),q(1));
  }
  // Geometry below is visual only. All joints use the same metre coordinates
  // as the pitch; the kick, plant and keeper anchors come from PenaltyModel.
  const {body:shape,palette}=ArcadeGait.figure;
  const skin=palette.skin, dark="#252321", ivory="#fff2d6";
  const mixPoint=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const joint=(p,r,color)=>ring(color,...project(p),r*scale(p[2]),simple||reducedActors?7:12);

  // Local coordinates in head radii. Tilt follows the keeper's dive.
  function head(center,front,tilt,turn=0) {
    const r=scale(center[2])*shape.head;
    ctx.save();
    if(simple||reducedActors){
      ring(front?skin:palette.hair,...project(center),r*1.12,8);
      ctx.restore();
      return;
    }
    ctx.translate(...project(center));
    ctx.rotate(tilt);
    ctx.scale(r,r);
    poly("#955638",[-1.02,-.04],[1.02,-.04],[.92,.38],[-.92,.38]);
    poly(skin,[-.84,-.63],[.59,-.84],[.86,-.42],[.79,.51],[.38,.99],
      [-.32,1],[-.78,.57]);
    poly("#9f5739",[-.84,-.63],[-.4,-.23],[-.47,.56],[-.32,1],[-.78,.57]);
    poly("#e4a176",[.57,-.59],[.86,-.42],[.79,.51],[.56,.19]);
    const hair=palette.hair;
    if(front){
      for(const side of [-1,1]){
        const x=side*shape.eye/shape.head;
        poly(hair,[x-.22,-.14],[x+.22,-.14],[x+.15,.01],[x-.16,.01]);
        rect(hair,x-.09,.06,.18,.14);
      }
      poly("#995339",[0,.04],[.19,.47],[-.09,.43]);
      poly("#663932",[-.26,.62],[.25,.62],[.17,.73],[-.17,.73]);
      poly(hair,[-.9,.13],[-.94,-.77],[-.4,-1.15],[.55,-1.07],[.94,-.61],
        [.83,.12],[.57,-.57],[-.14,-.38],[-.57,-.53]);
    } else {
      poly(hair,[-.84,.23],[-.95,-.61],[-.58,-1.03],[.36,-1.17],[.91,-.76],
        [.87,.22],[.65+turn,.34],[.51+turn,.82],[-.47+turn,.8],[-.61+turn,.41]);
      poly("#151523",[-.84,.23],[-.14,.36],[.65+turn,.34],[.51+turn,.82],[-.47+turn,.8]);
    }
    poly("#493842",[-.9,-.6],[-.52,-1.01],[.36,-1.1],[.77,-.8],[-.22,-.68]);
    ctx.restore();
  }

  // Draw a shaped shirt around the projected spine. The number and collar
  // turn with the shoulders rather than staying upright during a dive.
  function shirt(hips,neck,kit,number,front,yaw=0) {
    const [x,y]=project(hips), [a,b]=project(neck);
    const length=Math.hypot(a-x,b-y), size=scale(neck[2]);
    const tilt=Math.atan2(a-x,y-b);
    const trim=kit.secondary;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(tilt);
    ctx.scale(size*(1-.22*Math.abs(Math.sin(yaw))),length/.57);
    // Close the gap at the collar, including foreshortened diving poses.
    poly(skin,[-.061,-.56],[-.056,-.68],[.056,-.68],[.061,-.56]);
    poly("#774436",[-.061,-.56],[-.056,-.68],[.056,-.68],[0,-.565]);
    poly(kit.primary,[-.19,.02],[-shape.waist,-.16],[-shape.chest,-.37],[-.231,-.47],[-.218,-.51],[-.19,-.535],
      [-.077,-.58],[.077,-.58],[.19,-.535],[.218,-.51],[.231,-.47],[shape.chest,-.37],[shape.waist,-.16],[.19,.02]);
    if(!simple&&!reducedActors){
      poly("#06152650",[-.235,-.48],[-.14,-.39],[-.09,-.09],[.09,.02],[-.19,.02],[-.17,-.16]);
      poly("#fff9d82e",[.20,-.52],[.228,-.46],[.17,-.16],[.19,.02],[.13,-.05]);
      poly("#08162933",[-.18,-.045],[.07,-.077],[.19,.02],[-.19,.02]);
      for(const s of [-1,1]){
        poly(trim,[.086*s,-.57],[.21*s,-.53],[.226*s,-.49],[.09*s,-.54]);
      }
      poly(trim,[-.105,-.574],[.105,-.574],[.066,-.507],[0,front?-.465:-.49],[-.066,-.507]);
      poly(skin,[-.073,-.58],[.073,-.58],[.046,-.537],[0,-.52],[-.046,-.537]);
    }
    if(number!=null){
      const offset=-.055*Math.sin(yaw);
      // Keep dark club colours legible without replacing the kit palette.
      const light=parseInt(kit.primary.slice(1,3),16)*.3+
        parseInt(kit.primary.slice(3,5),16)*.59+parseInt(kit.primary.slice(5,7),16)*.11;
      ctx.fillStyle=light<130?ivory:dark;
      ctx.textAlign="center";
      ctx.font="900 30px Arial";
      ctx.scale(.009,.01);
      ctx.fillText(String(number),offset/.009,-15,33);
    }
    ctx.restore();
    head([neck[0]+.163*Math.sin(tilt),neck[1]+.163*Math.cos(tilt),neck[2]],
      front,tilt*.78,Math.sin(yaw)*.22);
  }

  function arm(shoulder,elbow,wrist,kit,keeper=false) {
    const cuff=mixPoint(shoulder,elbow,.62);
    joint(shoulder,.081,kit.primary);
    limb(shoulder,cuff,.087,.072,kit.primary);
    limb(mixPoint(shoulder,cuff,.82),cuff,.076,.073,kit.secondary);
    limb(cuff,elbow,.061,.05,keeper?kit.primary:skin);
    joint(elbow,.05,keeper?kit.primary:skin);
    limb(elbow,wrist,.054,.034,keeper?kit.primary:skin);
    if(keeper){
      limb(mixPoint(elbow,wrist,.72),wrist,.054,.062,dark);
      joint(wrist,.093,"#effada");
      joint([wrist[0]-.058,wrist[1]-.03,wrist[2]],.043,ivory);
    } else {
      joint([wrist[0],wrist[1]-.025,wrist[2]],shape.hand,skin);
      if(!simple&&!reducedActors){
        joint([wrist[0],wrist[1]-.055,wrist[2]],.032,skin);
        joint([wrist[0]+Math.sign(elbow[0]-wrist[0])*.035,wrist[1]-.019,wrist[2]],.019,skin);
      }
    }
  }

  function boot(ankle,toe,color) {
    // The projected foot can point straight into the camera. Give both
    // endpoints volume, even when they project to the same pixel.
    const [x,y]=project(ankle), [u,v]=project(toe), s=scale(ankle[2]);
    const sole=.029*s, radius=.059*s;
    line(dark,radius*1.86,[x,y+sole],[u,v+sole*.52]);
    ring(dark,x,y+sole,radius*.92,7);
    ring(dark,u,v+sole*.52,radius*.91,7);
    limb(ankle,toe,.059,.049,color);
    joint(ankle,.059,color);
    joint(toe,.049,color);
    poly("#fff5d57a",[x-radius*.74,y],[x,y-radius*.7],[u+radius*.52,v-radius*.22]);
  }

  function leg(upper,knee,ankle,toe,kit,shoe) {
    const hem=mixPoint(upper,knee,.62);
    const sock=mixPoint(knee,ankle,.13), calf=mixPoint(knee,ankle,.42);
    limb(upper,hem,.117,.096,kit.secondary);
    limb(mixPoint(upper,knee,.56),hem,.098,.097,kit.primary);
    limb(hem,knee,.08,.066,skin);
    joint(knee,.066,skin);
    limb(knee,sock,.064,.062,skin);
    limb(sock,calf,.07,.073,kit.primary);
    limb(calf,ankle,.073,.042,kit.primary);
    limb(sock,mixPoint(knee,ankle,.21),.071,.072,kit.secondary);
    boot(ankle,toe,shoe);
  }

  function striker(club,progress,flight,approach,walk,walkBlend,origin,heading,dribbling,trap,passing,gait) {
    const pose=M.kickPose(progress,flight,w<h,approach,gait.phase,gait.weight,origin,heading,dribbling,trap,passing,gait);
    const [x,hip,z]=pose.hip, [leanX,leanZ]=pose.lean;
    const cs=Math.cos(pose.yaw), sn=Math.sin(pose.yaw);
    const pos=(dx,y,dz=0)=>[x+dx*cs+dz*sn,y,z-dx*sn+dz*cs];
    const neck=pos(leanX,hip+.575,leanZ);
    shadow(x,z,.49);
    for(const side of [-1,1]){
      const foot=side===-1?pose.left:pose.right;
      const upper=pos(.099*side,hip);
      const bend=.10+.28*Math.max(0,foot[1]-.075);
      const knee=mixPoint(upper,foot,.5);
      knee[0]+=.021*side+bend*Math.sin(pose.heading);
      knee[1]+=.025;
      knee[2]+=bend*Math.cos(pose.heading);
      // Keep the original shoe-to-ball contact point for every heading.
      const toeX=.07*Math.cos(pose.heading)+.12*Math.sin(pose.heading);
      const toeZ=-.07*Math.sin(pose.heading)+.12*Math.cos(pose.heading);
      leg(upper,knee,foot,[foot[0]+toeX,foot[1]-.045,foot[2]+toeZ],club,"#ff9536");
      const swing=pose.arm*side;
      const shoulder=pos(.20*side+leanX,hip+.485,leanZ);
      const elbow=pos(side*(.3+.16*pose.balance)+leanX,hip+.21+.1*pose.balance,leanZ-.18*swing);
      const hand=pos(side*(.345+.30*pose.balance)+leanX,hip-.025+.23*pose.balance+.13*Math.abs(swing),
        leanZ+.085-.32*swing);
      arm(shoulder,elbow,hand,club);
    }
    limb(pos(0,hip-.077),pos(0,hip+.03),.203,.18,club.secondary);
    shirt(pose.hip,neck,club,club.number||9,false,pose.yaw);
  }

  const keeperKit={primary:"#ffac25",secondary:"#202335"};
  function goalie(plan,time,idle) {
    const k=M.keeper(plan,time), d=k.dive, z=11;
    const x=k.x+idle, {y,land}=k;
    const point=(a,b)=>[a,b,z];
    const neck=point(x+d*.45,y+.55-(.24+.26*land)*Math.abs(d));
    const tilt=Math.atan2(neck[0]-x,neck[1]-y);
    shadow(x,z,.68);
    for(const side of [-1,1]){
      const knee=point(x+.29*side-.39*d,Math.max(.09,y-.4+.16*Math.abs(d)));
      const foot=point(x+.42*side-.81*d,.065+Math.abs(d)*(.35+side*.13)*(1-land));
      leg(point(x+side*.11,y),knee,foot,[foot[0]+side*.082,foot[1]-.025,z-.09],keeperKit,"#172039");
      const shoulder=point(neck[0]+side*.19*Math.cos(tilt)-.07*Math.sin(tilt),
        neck[1]-side*.19*Math.sin(tilt)-.07*Math.cos(tilt));
      const glove=point(k.handsX+idle+side*(.66-.56*Math.abs(d)),
                        k.handsY-.53*(1-Math.abs(d))+side*.14*Math.abs(d)*(1-land));
      const elbow=mixPoint(shoulder,glove,.5);
      elbow[0]+=.07*side*(1-Math.abs(d));
      elbow[1]-=.065;
      arm(shoulder,elbow,glove,keeperKit,true);
    }
    shirt(point(x,y),neck,keeperKit,null,true);
  }

  function fieldPlayer(p,kit,number,now,role,follow=0){
    const {x,z}=p, front=role==="defender";
    const tracker=actorMotions[number]||(actorMotions[number]=motion()),gait=measure(tracker,x,z,now);
    const step=gait.stepLeft*gait.weight,hip=.89+gait.bob,fwdX=Math.sin(gait.direction),fwdZ=Math.cos(gait.direction);
    const pos=(dx,y,dz=0)=>[x+dx,y,z+dz];
    const kick=Math.sin(Math.min(1,follow)*Math.PI);
    shadow(x,z,.43);
    for(const side of [-1,1]){
      const stride=(side===-1?gait.stepLeft:gait.stepRight)*gait.weight,striking=side===1?kick:0;
      const lift=(side===-1?gait.liftLeft:gait.liftRight)*gait.weight;
      const knee=pos(side*(front ? .20 : .14)+fwdX*.07*stride,.48+.07*lift+.12*striking,(front?-.15:.1)+fwdZ*.07*stride);
      const foot=pos(side*(front?.23:.19)+fwdX*.18*stride,.07+.10*lift+.32*striking,
        (front?0:side*.19+.11*striking)+fwdZ*.18*stride);
      leg(pos(side*.10,hip),knee,foot,[foot[0]+.06*side,foot[1]-.03,foot[2]+(front?-.13:.13)],kit,"#e7d4be");
      const swing=side===-1?gait.armLeft:gait.armRight;
      const elbow=pos(side*(.31+.12*kick)+fwdX*.18*swing,hip+.2,-.07+fwdZ*.18*swing);
      const hand=pos(side*(.385+.21*kick)+fwdX*.32*swing,hip+.02+.1*Math.abs(step)+.29*kick,-.13+fwdZ*.32*swing);
      arm(pos(side*.20,hip+.48),elbow,hand,kit);
    }
    limb(pos(0,hip-.075),pos(0,hip+.04),.204,.18,kit.secondary);
    shirt(pos(0,hip),pos(gait.torsoRoll*.4,hip+.57,front?-.07:.05),kit,number,front);
  }
  function supporters({club,shot,flight,now,defender,opponent,passMode,passIndex,incomingBall,ballOrigin}) {
      if(defender)fieldPlayer(defender,opponent||{primary:"#a6afb7",secondary:"#252321"},"4",now,"defender");
      options.forEach((option,i)=>{
        const chosen=shot?.optionId===option.id, progress=chosen?M.clamp(flight/Math.max(.01,shot.runnerDuration||shot.passDuration),0,1):0;
        const pos={x:option.position.x+(option.target.x-option.position.x)*progress,z:option.position.z+(option.target.z-option.position.z)*progress};
        const follow=chosen&&shot?.follow?Math.max(0,(flight-shot.passDuration)/Math.max(.22,shot.settle)):0;
        fieldPlayer({x:pos.x-.19,z:pos.z-.32},club,String(option.number),now,"receiver",follow);
        if(!shot && !incomingBall){
          const selected=passMode && i===passIndex;
          const [rx,ry]=project([option.target.x,0,option.target.z]);
          if(selected){
            const from=project([ballOrigin.x,0,ballOrigin.z]);
            ctx.save();
            ctx.setLineDash([7,6]);
            line("#fff1b1",2,from,[rx,ry]);
            ctx.restore();
            ctx.beginPath();
            ctx.ellipse(rx,ry,scale(option.target.z)*.35,scale(option.target.z)*.15,0,0,Math.PI*2);
            ctx.strokeStyle="#fff1b1";ctx.lineWidth=3;ctx.stroke();
          }
          const [tx,ty]=project([pos.x-.19,1.94,pos.z-.32]);
          const label="#"+option.number;
          ctx.font="bold 13px Arial";ctx.textAlign="center";
          rect(selected?"#ffe08f":"#152c25",tx-17,ty-18,34,19);
          ctx.fillStyle=selected?"#16221d":"#fff7dd";ctx.fillText(label,tx,ty-4);
        }
      });
  }
  // Supporting players do not move while the user is executing a shot.
  // On a slow device keep their last idle pose in a tight transparent layer;
  // the striker, keeper and ball still redraw their real animation every frame.
  function renderSupporters(state) {
    if(!reducedActors||state.run<=0||state.passMode||state.shot?.kind==="pass"||state.shot?.result==="Tackled"){
      supportCache=null;supporters(state);return;
    }
    const labels=!state.shot&&!state.incomingBall;
    const key=[labels,simple,state.club.name,state.defender?.x,state.defender?.z].join("|");
    if(!supportCache||supportCache.key!==key){
      const positions=options.map(o=>({x:o.position.x-.19,z:o.position.z-.32}));
      if(state.defender)positions.push(state.defender);
      if(!positions.length)return;
      const corners=[];
      for(const {x,z} of positions)for(const ox of [-1.25,1.25])for(const oz of [-.7,.7])for(const y of [0,2.4])corners.push(project([x+ox,y,z+oz]));
      const left=Math.max(0,Math.floor(Math.min(...corners.map(p=>p[0]))-26));
      const top=Math.max(0,Math.floor(Math.min(...corners.map(p=>p[1]))-26));
      const right=Math.min(w,Math.ceil(Math.max(...corners.map(p=>p[0]))+26));
      const bottom=Math.min(h,Math.ceil(Math.max(...corners.map(p=>p[1]))+26));
      const width=right-left,height=bottom-top;
      if(width<=0||height<=0)return;
      supportLayer.width=Math.ceil(width*ratio);supportLayer.height=Math.ceil(height*ratio);
      ctx=supportLayer.getContext("2d");
      ctx.setTransform(ratio,0,0,ratio,-left*ratio,-top*ratio);
      ctx.lineJoin="round";
      try{supporters(state);}finally{ctx=mainCtx;}
      supportCache={key,left,top,width:supportLayer.width/ratio,height:supportLayer.height/ratio};
    }
    const {left,top,width,height}=supportCache;
    ctx.drawImage(supportLayer,left,top,width,height);
  }
  function render(state) {
    const {club,target,run,shot,flight,now,plan,approach,walk,walkBlend,heading=0,defender,opponent,passMode=false,passIndex=0,incomingBall,ballOrigin=layout.origin}=state;
    // Change pixel density outside the action, not at impact or during flight.
    if(state.adjustResolution&&state.reducedActors&&!reducedResolution)setResolution(true);
    prepareScenery(club);
    reducedActors=Boolean(state.reducedActors);
    const detail=simple||reducedActors?"reduced":"full";
    if(canvas.dataset&&canvas.dataset.actorDetail!==detail)canvas.dataset.actorDetail=detail;
    ctx.drawImage(scenery,0,0,w,h);
    const keeperTime=shot?(shot.kind==="pass"?(shot.follow?flight-shot.passDuration-shot.settle:-.2):flight):run*M.runTime-M.runTime;
    goalie(plan,keeperTime,run===0?.12*Math.sin(now*3):0);
    const ball=shot?M.ball(shot,flight):incomingBall||{x:ballOrigin.x,y:.11,z:ballOrigin.z};
    shadow(ball.x,ball.z,.145);
    if(layout.kind==="open")renderSupporters(state);
    const gait=measure(strikerMotion,ballOrigin.x+(approach?.x||0),ballOrigin.z+(approach?.z||0),now,!shot&&!incomingBall&&run===0);
    striker(club,run,flight,approach,walk,walkBlend,ballOrigin,heading,layout.kind==="open",state.trap||0,passMode,gait);
    if(!shot&&!passMode&&(!incomingBall||state.aimingCross)){
      const [x,y]=project([target.x,target.y,11]);
      const r=Math.max(10,unit*.21);
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);
      ctx.strokeStyle="#102a39";ctx.lineWidth=5;ctx.stroke();
      ctx.strokeStyle="#faff91";ctx.lineWidth=2.5;ctx.stroke();
      ring("#faff91",x,y,3);
    }
    const [x,y]=project([ball.x,ball.y,ball.z]),r=scale(ball.z)*.115;
    if(shot && shot.result!=="Tackled" && flight<.09){
      ctx.beginPath();ctx.arc(x,y,r+3+flight*70,0,Math.PI*2);
      ctx.strokeStyle="#fff4c2";ctx.lineWidth=2;ctx.stroke();
    }
    if(simple){
      ring("#122731",x,y,r+2,12);
      ring("#fffdf0",x,y,r,12);
      if(r>=6)ring("#122731",x,y,r*.35,5);
      return;
    }
    ring("#132c35",x,y,r+1,12);
    ring("#fffdf0",x,y,r,12);
    ring("#14243a",x,y,r*.4,5);
    for(let i=0;i<5;i++){
      const angle=i*2*Math.PI/5+(shot?M.ballSpin(shot,flight,ball):0)+(layout.kind==="open"?ballOrigin.x*5+ballOrigin.z*5:0);
      ring("#14243a",x+r*.78*Math.cos(angle),y+r*.78*Math.sin(angle),r*.21,5);
    }
  }
  return {resize,render,groundAt:(x,y)=>{const rect=canvas.getBoundingClientRect();const s=Math.max(.5,(y-rect.top-horizon)/eye);return {x:cameraX+(x-rect.left-mid)/s,z:cameraZ+near*camera/s-camera};},targetAt:(x,y)=>M.aim((x-mid)/unit+cameraX,(base-y)/unit)};
}
