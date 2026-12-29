// Original vector scenery. These are illustrative grounds, not depictions of real venues.
const StadiumScenes=(()=>{
  "use strict";
  const hash=s=>{let n=2166136261;for(const c of String(s))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return n;};
  const blend=(a,b,t)=>{
    if(!/^#[0-9a-f]{6}$/i.test(a))a="#d9bd87";
    const channel=i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,"0");
    return "#"+channel(1)+channel(3)+channel(5);
  };
  function forClub(club,league){
    const base=hash(club.id+"|"+league.id),variant=base%3;
    const kind=/ekstraklasa|virsliga/.test(league.id)?"urban":/wm-[ab]-/.test(league.id)?"local":"municipal";
    const accent=blend(club.color,"#405c49",.54);
    const label=kind==="urban"?"Urban ground":kind==="municipal"?"Municipal ground":variant===0?"Village ground":variant===1?"Woodland ground":"Field-side ground";
    let seed=base||1;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const out=[],add=s=>out.push(s),fmt=n=>Math.round(n*10)/10;
    const polygon=(ps,fill,stroke="",sw=1)=>add('<polygon points="'+ps.map(p=>p.map(fmt).join(",")).join(" ")+'" fill="'+fill+'"'+(stroke?' stroke="'+stroke+'" stroke-width="'+sw+'" stroke-linejoin="round"':"")+'/>');
    const line=(ps,col,w=2)=>add('<polyline points="'+ps.map(p=>p.map(fmt).join(",")).join(" ")+'" fill="none" stroke="'+col+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"/>');
    const rect=(x,y,w,h,fill)=>add('<rect x="'+fmt(x)+'" y="'+fmt(y)+'" width="'+fmt(w)+'" height="'+fmt(h)+'" fill="'+fill+'"/>');
    const ellipse=(x,y,rx,ry,fill)=>add('<ellipse cx="'+fmt(x)+'" cy="'+fmt(y)+'" rx="'+fmt(rx)+'" ry="'+fmt(ry)+'" fill="'+fill+'"/>');
    rect(0,0,1600,1000,"#17261f");
    polygon([[0,315],[160,230],[285,273],[420,218],[620,295],[780,218],[940,263],[1090,207],[1270,278],[1430,224],[1600,293],[1600,1000],[0,1000]],"#243b2e");
    polygon([[0,365],[190,294],[330,336],[520,285],[720,338],[900,282],[1120,344],[1320,286],[1600,359],[1600,1000],[0,1000]],"#344b3b");
    const tree=(x,y,h)=>{
      ellipse(x,y,h*.33,h*.10,"#213a2b");
      rect(x-3,y-h*.33,6,h*.34,"#715d48");
      for(let j=0;j<3;j++){const top=y-h+j*h*.2,w=h*(.25+j*.055);polygon([[x,top],[x-w,top+h*.47],[x+w,top+h*.47]],["#223d2c","#365a3e","#486749"][j]);}
    };
    const screenHouse=(x,y,w,h,roof)=>{
      rect(x,y-h,w,h,"#516050");
      polygon([[x+w,y-h],[x+w+18,y-h-12],[x+w+18,y-12],[x+w,y]],"#35483b");
      polygon([[x-8,y-h],[x+w*.49,y-h-35],[x+w+10,y-h],[x+w+18,y-h-16],[x+w*.48+18,y-h-46]],roof);
      rect(x+w*.16,y-h*.65,12,17,"#334a42");rect(x+w*.55,y-h*.64,12,17,"#334a42");
    };
    if(kind==="urban"){
      // Generic city silhouette and blocks, not actual architecture.
      for(let i=0;i<20;i++){const x=i*84+rand()*22,w=56+rand()*37,h=56+rand()*(variant===1?150:110),y=340+rand()*35;rect(x,y-h,w,h,i%3===0?"#3e5048":"#41584e");polygon([[x,y-h],[x+14,y-h-10],[x+w+14,y-h-10],[x+w,y-h]],"#59675e");for(let r=1;r<h/26;r++)for(let c=1;c<w/18;c++)rect(x+c*15,y-r*24,6,9,(i+r+c)%5===0?"#9b8c63":"#2d4138");}
      rect(0,365,1600,28,"#47574f");
    }else{
      if(kind==="local"&&variant===2){
        polygon([[0,390],[550,338],[910,391],[660,610],[0,690]],"#496147");
        for(let i=0;i<7;i++)line([[0,420+i*33],[720-i*20,355+i*31]],"#617550",7);
      }
      if(kind==="local"&&variant===1)polygon([[0,630],[245,450],[430,510],[150,755],[0,795]],"#344e50");
      for(let i=0;i<(kind==="local"?37:23);i++){let x=i*(1600/(kind==="local"?37:23))+rand()*44,y=385+rand()*75;tree(x,y,48+rand()*52);}
      for(let i=0;i<(kind==="local"?3:7);i++)screenHouse(15+i*84+rand()*12,455+rand()*55,48+rand()*24,36+rand()*25,i%2?"#715b43":"#586653");
    }
    // A public access road and parking/forecourt.
    polygon([[0,805],[1600,712],[1600,820],[0,918]],"#536255");
    line([[0,858],[1600,767]],"#adad88",3);
    for(let i=0;i<15;i++){const x=i*110+12;line([[x,855-x*.057],[x+45,852-x*.057]],"#b8aa76",3);}
    if(kind==="urban")polygon([[1030,805],[1460,774],[1575,920],[1110,948]],"#47564b");
    else polygon([[1190,790],[1450,770],[1500,895],[1260,910]],"#48594b");
    for(let i=0;i<(kind==="urban"?10:3);i++){const x=kind==="urban"?1080+i*43:1245+i*57,y=835-i*3;rect(x,y,22,47,["#89948a","#998761","#677d70"][i%3]);rect(x+3,y+7,16,12,"#344b45");}
    // Mild isometric projection of the pitch and its invented structures.
    const ox=750+variant*32,oy=344+(base%4)*10;
    const p=(u,v,h=0)=>[ox+u*5.7-v*3.95,oy+u*.87+v*3.15-h*5.2];
    const quad=(u0,v0,u1,v1,h,fill,stroke="",sw=1)=>polygon([p(u0,v0,h),p(u1,v0,h),p(u1,v1,h),p(u0,v1,h)],fill,stroke,sw);
    const fieldLine=(coords,col="#c0d0a6",w=2.4)=>line(coords.map(q=>p(...q)),col,w);
    const block=(u,v,w,d,h,col)=>{
      polygon([p(u+w,v),p(u+w,v+d),p(u+w,v+d,h),p(u+w,v,h)],blend(col,"#243b2e",.38));
      polygon([p(u,v+d),p(u+w,v+d),p(u+w,v+d,h),p(u,v+d,h)],blend(col,"#243b2e",.19));
      quad(u,v,u+w,v+d,h,col);
    };
    quad(-12,-14,116,82,-.6,kind==="urban"?"#53665b":"#465b46");
    const rowColor=i=>i%2?blend(accent,"#52675a",.35):"#657a66";
    function longStand(side,rows,roof){
      const inner=side<0?-4:72;
      for(let i=0;i<rows;i++){
        const a=inner+side*i*2.25,b=inner+side*(i+1)*2.25,h=(i+1)*.84;
        polygon([p(-2,a,h-.84),p(107,a,h-.84),p(107,a,h),p(-2,a,h)],"#344d40");
        quad(-2,Math.min(a,b),107,Math.max(a,b),h,rowColor(i));
      }
      if(roof){const outer=inner+side*rows*2.25,h=rows*.84+4;
        for(const u of [0,34,70,105])fieldLine([[u,outer,0],[u,outer,h]],"#a0a997",3.1);
        quad(-5,Math.min(inner- side*1.5,outer+side*1),110,Math.max(inner-side*1.5,outer+side*1),h,blend(accent,"#687e70",.45),"#859182",1.3);
      }
    }
    function endStand(side,rows){
      const inner=side<0?-4:109;
      for(let i=0;i<rows;i++){
        const a=inner+side*i*2,b=inner+side*(i+1)*2,h=(i+1)*.75;
        polygon([p(a,0,h-.75),p(a,68,h-.75),p(a,68,h),p(a,0,h)],"#324b3e");
        quad(Math.min(a,b),0,Math.max(a,b),68,h,rowColor(i));
      }
    }
    if(kind==="urban"){longStand(-1,6+variant,true);endStand(-1,4+variant);}
    else if(kind==="municipal"){longStand(-1,3+variant,variant!==2);}
    else if(variant===0)longStand(-1,1,false);
    quad(0,0,105,68,0,"#506d4d");
    for(let u=0;u<105;u+=10)quad(u,0,Math.min(u+5,105),68,.02,"#5b7854");
    fieldLine([[0,0],[105,0],[105,68],[0,68],[0,0]]);
    fieldLine([[52.5,0],[52.5,68]]);
    const circle=[];for(let i=0;i<=36;i++){const a=i/36*Math.PI*2;circle.push([52.5+9.15*Math.cos(a),34+9.15*Math.sin(a),.04]);}fieldLine(circle);
    for(const side of [0,105]){
      const inward=side===0?1:-1;
      fieldLine([[side,13.85],[side+16.5*inward,13.85],[side+16.5*inward,54.15],[side,54.15]]);
      fieldLine([[side,24.8],[side+5.5*inward,24.8],[side+5.5*inward,43.2],[side,43.2]]);
      fieldLine([[side,30.34,0],[side,30.34,2.44],[side,37.66,2.44],[side,37.66,0]],"#e1dfc5",3.7);
      fieldLine([[side,30.34,2.44],[side-inward*2,30.34,0],[side-inward*2,37.66,0],[side,37.66,2.44]],"#c0cdb4",1.6);
    }
    if(kind==="urban"){endStand(1,4+variant);longStand(1,5+variant,false);}
    else if(kind==="municipal"){longStand(1,variant===1?3:2,false);}
    else{
      if(variant===1)longStand(1,1,false);
      block(-10,51,13,9,4,"#60715d");quad(-12,49,5,62,4.6,accent);
      for(const v of [10,25,43,59])fieldLine([[-3,v,0],[-3,v,1.3]],"#a0a48a",2);
      fieldLine([[-3,0,1.1],[-3,68,1.1]],"#9fa58d",1.25);
    }
    // Floodlights: major and municipal grounds only, with distinct arrangements.
    if(kind!=="local"||variant===2)for(const [u,v] of kind==="urban"?[[-9,-10],[114,-10],[-9,79],[114,79]]:kind==="municipal"?[[-6,-8],[111,75]]:[[-6,-4],[111,72]]){
      const h=kind==="urban"?20:kind==="municipal"?13:8,pt=p(u,v,h);
      fieldLine([[u,v,0],[u,v,h]],"#a6ae9c",3.5);
      rect(pt[0]-12,pt[1]-3,24,8,"#8d9a83");
      rect(pt[0]-9,pt[1]-1,6,3,"#d4c493");rect(pt[0]+3,pt[1]-1,6,3,"#d4c493");
    }
    // Sparse foreground trees or compact city plants frame the ground.
    for(let i=0;i<(kind==="urban"?6:13);i++){const x=i%2?1400+rand()*150:70+rand()*290,y=720+rand()*215;tree(x,y,58+rand()*72);}
    const mirror=base%2!==0?' transform="translate(1600 0) scale(-1 1)"':"";
    return {kind,label,svg:'<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000"><title>Illustrative football surroundings</title><g'+mirror+'>'+out.join("")+'</g></svg>'};
  }
  return Object.freeze({forClub});
})();
if(typeof module==="object"&&module.exports)module.exports=StadiumScenes;
