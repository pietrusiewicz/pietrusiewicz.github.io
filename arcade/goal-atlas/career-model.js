(function (root, factory) {
  "use strict";
  const model = factory(typeof module === "object" && module.exports ? require("./catalog/football-catalog.js") : root.FootballCatalog);
  if (typeof module === "object" && module.exports) module.exports = model;
  else root.CareerModel = model;
})(typeof globalThis !== "undefined" ? globalThis : this, function (catalog) {
  "use strict";
  const competitions=Object.freeze(catalog.competitions);
  const DEFAULT="lv-3-west-2026";
  const competition=s=>competitions.find(c=>c.id===(typeof s==="string"?s:s?.competition))||competitions[0];
  const clubsFor=s=>competition(s).clubs;
  const CLUBS=clubsFor(DEFAULT), defaultLeague=competition(DEFAULT);
  const START=defaultLeague.start,KICKOFF=defaultLeague.kickoff,END=defaultLeague.end;
  const allClubs=competitions.flatMap(c=>c.clubs);
  const DAY = 86400000;
  const utc = date => new Date(date + "T00:00:00Z");
  const iso = date => date.toISOString().slice(0,10);
  const addDays = (date, n) => iso(new Date(utc(date).getTime() + n * DAY));
  const dayOfWeek = date => utc(date).getUTCDay();
  const validDate = date => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(utc(date).getTime()) && iso(utc(date)) === date;
  function club(id) { return allClubs.find(c => c.id === id); }
  function schedule(league) {
    // Circle method with one bye for odd club counts. Stable club order preserves legacy fixture IDs.
    let wheel=league.clubs.map(c=>c.id);
    if(wheel.length%2)wheel=wheel.concat(null);
    const first=[];
    for(let i=0;i<wheel.length-1;i++){
      const pairs=[];
      for(let j=0;j<wheel.length/2;j++){
        let a=wheel[j],b=wheel[wheel.length-1-j];
        if(a&&b)pairs.push(i%2?[b,a]:[a,b]);
      }
      first.push(pairs);wheel=[wheel[0],wheel[wheel.length-1],...wheel.slice(1,-1)];
    }
    const rounds=Array.from({length:league.cycles},(_,cycle)=>first.map(round=>round.map(pair=>cycle%2?pair.slice().reverse():pair.slice()))).flat();
    return rounds.map((pairs,i)=>({
      day:addDays(league.kickoff,i*league.interval+(league.breakAfter>0&&i>=league.breakAfter?league.breakDays:0)),number:i+1,
      matches:pairs.map(([home,away],j)=>({id:"r"+(i+1)+"m"+(j+1),home,away}))
    }));
  }
  const scheduleCache=new Map(competitions.map(c=>[c.id,schedule(c)]));
  const roundsFor=s=>scheduleCache.get(competition(s).id);
  const matchesPerClub=s=>(clubsFor(s).length-1)*competition(s).cycles;
  const ROUNDS=roundsFor(DEFAULT);
  function profile(raw) {
    const name=typeof raw?.name==="string"?raw.name.trim().slice(0,28):"";
    const number=Number.isInteger(raw?.number)&&raw.number>=1&&raw.number<=99?raw.number:9;
    return {name:name||"Player",number};
  }
  function editProfile(s,raw){return {...s,player:profile(raw)};}
  function fresh(id="talsi", leagueId) {
    const league=competition(leagueId||competitions.find(c=>c.clubs.some(x=>x.id===id))?.id);
    const selected=league.clubs.some(c=>c.id===id)?id:league.clubs[0].id;
    return {version:1, competition:league.id, club:selected, day:league.start, results:{}, trainingDays:[], highlights:{}, pending:null, player:profile(null)};
  }
  function resultFor(match){
    // Deterministic fictional score, stable across reloads. No external match data.
    let hash=2166136261;
    for(const ch of match.id+match.home+match.away) hash=Math.imul(hash^ch.charCodeAt(0),16777619)>>>0;
    return {homeGoals:hash%4,awayGoals:(((hash>>>16)^hash)>>>0)%4};
  }
  function restore(raw){
    const s=fresh(raw?.club,raw?.competition);
    const league=competition(s),rounds=roundsFor(s);
    if(!raw||raw.version!==1||!validDate(raw.day)||raw.day<league.start||raw.day>league.end)return s;
    s.day=raw.day;s.player=profile(raw.player);
    if(Array.isArray(raw.trainingDays))s.trainingDays=Array.from(new Set(raw.trainingDays.filter(d=>validDate(d)&&d>=league.start&&d<=s.day&&dayEvent(s,d).type!=="match")));
    for(const r of rounds) {
      // Only accept complete prior rounds with reproducible scores.
      if(r.day>s.day || !r.matches.every(m=>raw.results && Object.prototype.hasOwnProperty.call(raw.results,m.id)))continue;
      for(const m of r.matches){
        const outcome=raw.highlights?.[m.id];
        if(isHighlight(s,m) && validEvents(s,m,outcome)){
          s.highlights[m.id]=outcome;s.results[m.id]=highlightScore(s,m,outcome);
        }else s.results[m.id]=resultFor(m);
      }
    }
    // A corrupted save must never have progressed past an unresolved round.
    const pending=rounds.find(r=>r.day<s.day && !complete(s,r));
    if(pending){s.day=pending.day;for(const r of rounds.filter(x=>x.day>pending.day))for(const m of r.matches)delete s.results[m.id];s.trainingDays=s.trainingDays.filter(d=>d<=s.day);for(const id of Object.keys(s.highlights))if(!s.results[id])delete s.highlights[id];}
    const candidate=highlight(s);
    if(candidate && raw.pending?.matchId===candidate.id && validToken(raw.pending.token))s.pending={matchId:candidate.id,token:raw.pending.token};
    return s;
  }
  function validToken(value){return typeof value==="string"&&/^[a-f0-9-]{16,64}$/i.test(value);}
  function isHighlight(s,m){
    const games=roundsFor(s).flatMap(r=>r.matches).filter(x=>x.home===s.club||x.away===s.club);
    const n=games.findIndex(x=>x.id===m.id);
    return n>=0;
  }
  function highlight(s){
    const r=nextRound(s);
    if(!r||r.day!==s.day)return null;
    const m=r.matches.find(x=>(x.home===s.club||x.away===s.club)&&isHighlight(s,x));
    return m?{...m,kind:highlightKind(s,m),minute:65}:null;
  }
  function highlightKind(s,m){
    const games=roundsFor(s).flatMap(r=>r.matches).filter(x=>x.home===s.club||x.away===s.club);
    return games.findIndex(x=>x.id===m.id)%8===4?"penalty":"shot";
  }
  function chancesFor(s,m){
    if(highlightKind(s,m)==="penalty")return [{kind:"penalty",scenario:"penalty",minute:65}];
    const games=roundsFor(s).flatMap(r=>r.matches).filter(x=>x.home===s.club||x.away===s.club), n=Math.max(0,games.findIndex(x=>x.id===m.id));
    const types=["through","cross","wing"], count=3-n%3;
    const minutes=count===3?[18,43,69]:count===2?[26,71]:[65];
    return minutes.map((minute,i)=>({kind:"shot",scenario:types[(n+i)%3],minute}));
  }
  const goalContribution=outcome=>outcome==="Goal"||outcome==="Assist";
  const eventsOf=outcome=>Array.isArray(outcome)?outcome:typeof outcome==="string"?[{minute:65,outcome}]:[];
  function validEvents(s,m,outcome){
    if(!Array.isArray(outcome))return validOutcome(s,m,outcome);
    const chances=chancesFor(s,m);
    return outcome.length===chances.length&&outcome.every((e,i)=>e&&Number.isInteger(e.minute)&&e.minute>=1&&e.minute<=chances[i].minute&&(i===0||e.minute>outcome[i-1].minute)&&validOutcome(s,m,e.outcome));
  }
  function validOutcome(s,m,outcome){return ["Goal","Miss","Saved"].includes(outcome)||(highlightKind(s,m)!=="penalty"&&["Assist","Pass completed","Intercepted","Missed pass","Blocked","Tackled"].includes(outcome));}
  function scoreAt(s,m,minute,outcome){
    const base=resultFor(m), times=[17,44,80];
    const extra=Array.isArray(outcome)?eventsOf(outcome).filter(e=>e.minute<=minute&&goalContribution(e.outcome)).length:Number(minute>=(m.minute??65)&&goalContribution(outcome));
    const homeGoals=times.slice(0,base.homeGoals).filter(t=>t<=minute).length;
    const awayGoals=times.slice(0,base.awayGoals).filter(t=>t+3<=minute).length;
    return {homeGoals:homeGoals+extra*Number(s.club===m.home),awayGoals:awayGoals+extra*Number(s.club===m.away)};
  }
  function highlightScore(s,m,outcome){
    const base=resultFor(m);
    // Ordinary goals are simulated; only the playable chance contributes the player's goal.
    const goals=eventsOf(outcome).filter(e=>goalContribution(e.outcome)).length;
    if(s.club===m.home)base.homeGoals+=goals;
    else base.awayGoals+=goals;
    return base;
  }
  function startHighlight(s,token){
    const m=highlight(s);return m&&validToken(token)?{...s,pending:{matchId:m.id,token}}:s;
  }
  function cancelHighlight(s,token){
    return s.pending?.token===token?{...s,pending:null}:s;
  }
  function finishHighlight(s,token,outcome){
    const m=highlight(s);
    if(!m||s.pending?.matchId!==m.id||s.pending.token!==token||!validEvents(s,m,outcome))return s;
    const simulated=simulate(s);
    return {...simulated,results:{...simulated.results,[m.id]:highlightScore(s,m,outcome)},highlights:{...s.highlights,[m.id]:outcome}};
  }
  function playerStats(s){
    const played=roundsFor(s).flatMap(r=>r.matches).filter(m=>s.results[m.id]&&(m.home===s.club||m.away===s.club));
    const events=played.flatMap(m=>eventsOf(s.highlights[m.id]));
    const goals=events.filter(e=>e.outcome==="Goal").length;
    const assists=events.filter(e=>e.outcome==="Assist").length;
    const rating={Goal:8,Assist:7.7,"Pass completed":6.8,Blocked:5.8,Intercepted:5.5,Tackled:5.5,"Missed pass":5.5,Miss:5.5,Saved:5.5};
    const ratings=played.map(m=>{const events=eventsOf(s.highlights[m.id]);return events.length?events.reduce((sum,e)=>sum+(rating[e.outcome]??6),0)/events.length:6;});
    return {appearances:played.length,goals,assists,rating:ratings.length?ratings.reduce((a,b)=>a+b,0)/ratings.length:null};
  }
  function complete(s,r){return r.matches.every(m=>Object.prototype.hasOwnProperty.call(s.results,m.id));}
  function nextRound(s){return roundsFor(s).find(r=>!complete(s,r));}
  function nextMatch(s){for(const r of roundsFor(s)){const m=r.matches.find(m=>(m.home===s.club||m.away===s.club)&&!s.results[m.id]);if(m)return {...m,day:r.day,number:r.number};}return null;}
  function advance(s,until){
    const round=nextRound(s);
    if(round && round.day<=s.day)return s;
    const target=until && validDate(until) && until>s.day?until:addDays(s.day,1);
    const end=competition(s).end,day=[target,round?.day||end,end].sort()[0];
    const trainingDays=s.trainingDays;
    return {...s,day,trainingDays};
  }
  function simulate(s){
    const r=nextRound(s);
    if(!r || r.day!==s.day)return s;
    return {...s,pending:null,results:{...s.results,...Object.fromEntries(r.matches.map(m=>[m.id,resultFor(m)]))}};
  }
  // Standalone training is chosen by the player, not scheduled by the calendar.
  function canTrainOn(s,day=s.day){
    return validDate(day)&&day>=competition(s).start&&day<=s.day&&!s.trainingDays.includes(day)&&dayEvent(s,day).type!=="match";
  }
  function trainOn(s,day=s.day){
    return canTrainOn(s,day)?{...s,trainingDays:[...s.trainingDays,day].sort()}:s;
  }
  function train(s){
    if(![2,4].includes(dayOfWeek(s.day))||s.trainingDays.includes(s.day))return s;
    return {...s,trainingDays:[...s.trainingDays,s.day]};
  }
  function standings(s){
    const table=Object.fromEntries(clubsFor(s).map(c=>[c.id,{...c,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}]));
    for(const r of roundsFor(s))for(const m of r.matches){
      const res=s.results[m.id];if(!res)continue;
      const a=table[m.home], b=table[m.away];a.p++;b.p++;
      a.gf+=res.homeGoals;a.ga+=res.awayGoals;b.gf+=res.awayGoals;b.ga+=res.homeGoals;
      if(res.homeGoals>res.awayGoals){a.w++;a.pts+=3;b.l++;}
      else if(res.homeGoals<res.awayGoals){b.w++;b.pts+=3;a.l++;}
      else {a.d++;b.d++;a.pts++;b.pts++;}
    }
    return Object.values(table).sort((a,b)=>b.pts-a.pts||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.name.localeCompare(b.name));
  }
  function dayEvent(s,day){
    const round=roundsFor(s).find(r=>r.day===day);
    if(round){const match=round.matches.find(m=>m.home===s.club||m.away===s.club);return {type:match?"match":"bye",round,match,finished:complete(s,round)};}
    if(day>=competition(s).start && day<=competition(s).end && [2,4].includes(dayOfWeek(day)))return {type:"training",finished:s.trainingDays.includes(day)};
    return {type:"rest"};
  }
  function monthGrid(year,month){
    const first = new Date(Date.UTC(year,month,1)), shift=(first.getUTCDay()+6)%7;
    const count=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    let cells=[];for(let i=-shift+1;i<=count+(7-(shift+count)%7)%7;i++){
      const day=new Date(Date.UTC(year,month,i));cells.push({day:iso(day),number:day.getUTCDate(),inMonth:day.getUTCMonth()===month});
    }return cells;
  }
  return Object.freeze({competitions,competition,clubsFor,roundsFor,matchesPerClub,DEFAULT,CLUBS,START,KICKOFF,END,ROUNDS,club,fresh,restore,addDays,dayOfWeek,nextRound,nextMatch,advance,simulate,train,standings,complete,dayEvent,monthGrid,editProfile,canTrainOn,trainOn,highlight,chancesFor,startHighlight,cancelHighlight,finishHighlight,playerStats,scoreAt});
});
