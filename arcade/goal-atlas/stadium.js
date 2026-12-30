// Fictional grounds. Club colours and competition affect decoration only.
const GoalAtlasStadium = (() => {
  function profile(club) {
    const league=window.FootballCatalog?.competitions.find(c=>
      c.clubs.some(team=>team.name===club.name && team.color===club.primary));
    const tier=/^(lv-virsliga|pl-ekstraklasa)-/.test(league?.id) ? 2 :
      /^pl-wm-(iv|ko)-/.test(league?.id) ? 1 : 0;
    return {tier,accent:club.primary,seed:[...club.name].reduce((n,c)=>n+c.charCodeAt(0),0)};
  }

  function controls(canvas) {
    const group=document.getElementById("pk-visual");
    let simple=false;
    for(const button of group.querySelectorAll("button")){
      button.addEventListener("keydown",event=>{
        if(event.code==="Space" || event.code==="Enter") event.stopPropagation();
      });
      button.onclick=()=>{
        simple=button.value==="simple";
        for(const item of group.querySelectorAll("button")){
          item.setAttribute("aria-pressed",String(item===button));
        }
        canvas.focus({preventScroll:true});
      };
    }
    return ()=>simple;
  }

  // Drawn once per size, club or mode. No random calls in the render loop.
  function backdrop({ctx,w,h,deck,unit,rect,poly,line,ring},ground,simple){
    const {tier,accent,seed}=ground;
    const size=Math.min(w,h);
    const sky=ctx.createLinearGradient(0,0,0,deck);
    sky.addColorStop(0,simple?"#497b91":"#152343");
    sky.addColorStop(.64,simple?"#95c9cd":"#8d7395");
    sky.addColorStop(1,simple?"#f2dfb6":"#ffba88");
    rect(sky,0,0,w,h);
    const sunX=w*.74, sunY=deck*(simple ? .54 : .49);
    ring(simple?"#fff0c8":"#ffd39a",sunX,sunY,size*.042,24);
    for(let i=0;i<2;i++){
      const points=[[0,deck]];
      for(let j=0;j<=16;j++){
        const ridge=simple ? .82+i*.085+.012*Math.sin(j*.83+i)+.006*Math.cos(j*1.8)
          : .66+i*.14+.06*Math.sin(j*1.35+i*2)+.034*Math.cos(j*2.7);
        points.push([j*w/16,deck*ridge]);
      }
      poly((simple?["#69a0a8","#417a81"]:["#5d5775","#3d485f"])[i],...points,[w,deck]);
    }
    const ad=Math.max(11,unit*.31);
    if(simple){
      rect("#214e50",0,deck-ad*.63,w,ad*.63);
      rect(accent,0,deck-ad*.63,w,2);
      return;
    }
    const floor=deck-ad, roof=deck*(.56-.095*tier);
    // Stand sections, stair aisles and a cantilevered truss roof.
    const sections=Math.max(6,Math.round(w/95));
    const span=w/sections;
    const rows=5+tier*2;
    const colours=["#d9bd87","#a1bac3","#fbebd2",accent,"#566581","#304663"];
    for(let j=0;j<sections;j++){
      const x=j*span;
      const a=roof-Math.abs(x-w/2)*.034;
      const pitch=(floor-a)/(rows+1);
      rect("#142538",x,a,span+1,floor-a);
      for(let row=1;row<=rows;row++){
        const y=a+row*pitch, step=Math.max(4,Math.min(8,pitch*.68));
        rect("#33475d",x,y,span,1.5);
        rect("#697681",x+1,y,span*.07,2);
        for(let i=0;i*step<span*.86;i++){
          const n=Math.abs(Math.floor(Math.sin(seed+j*31+i*131+row*23)*2797));
          if(n%9<2-tier)continue;
          const cx=x+span*.1+i*step,cy=y+step*.67-(n%3)*.65;
          rect(colours[n%6],cx,cy-step*.54,step*.73,step*.62);
          rect("#d4ae8a",cx+step*.17,cy-step*.91,step*.36,step*.36);
        }
      }
      const depth=Math.max(6,size*.013);
      rect("#1c2a3c",x,a-depth,span+1,depth+1);
      for(let i=0;i<4;i++){
        const left=x+i*span/4;
        line("#687789",1,[left,a-depth],[left+span/8,a],[left+span/4,a-depth]);
      }
      rect("#d0d6cf",x,a-depth,span,2);
      rect(accent,x,a+1,span,Math.max(2,size*.005));
      if((j+seed)%3===0){
        const pole=x+span*.32, top=a-depth-size*.046;
        line("#c7c7b9",1.3,[pole,a-depth],[pole,top]);
        poly(accent,[pole,top],[pole+span*.35,top+2],[pole+span*.29,top+size*.022],[pole,top+size*.024]);
        line("#fff1d2",1.7,[pole,top+size*.012],[pole+span*.29,top+size*.013]);
      }
    }
    for(const side of [-1,1]){
      const x=w*(.5+.345*side), y=roof*.62;
      const cell=Math.max(2.4,size*.008);
      for(const sign of [-1,1])line("#233049",cell*.53,[x+sign*cell,y],[x+sign*cell*1.6,roof]);
      const glow=ctx.createRadialGradient(x,y,0,x,y,cell*11);
      glow.addColorStop(0,"#fff8cdba"); glow.addColorStop(1,"#fff8cd00");
      rect(glow,x-cell*11,y-cell*11,cell*22,cell*22);
      for(let i=-3-tier;i<=3+tier;i++)for(let row=-1;row<=1;row++){
        rect("#fffce3",x+cell*(i-.4),y+cell*row,cell*.78,cell*.77);
      }
    }
    rect("#132536",0,floor,w,ad);
    ctx.font="800 "+ad*.53+"px Arial";
    ctx.textAlign="center";
    for(let x=w/2-Math.ceil(w/(ad*12))*ad*6;x<w+ad*3;x+=ad*6){
      ctx.fillStyle="#f4ecda";
      ctx.fillText("GOAL ATLAS",x,floor+ad*.7);
      for(let i=0;i<3;i++){
        const a=x+ad*(2.45+i*.29);
        poly(accent,[a,floor+ad*.8],[a+ad*.21,floor+ad*.2],[a+ad*.4,floor+ad*.2],[a+ad*.19,floor+ad*.8]);
      }
    }
  }
  return {profile,controls,backdrop};
})();
