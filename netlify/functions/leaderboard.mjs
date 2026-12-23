import { getStore } from '@netlify/blobs';
export default async (request) => {
 const send=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
 try {
  if(request.method!=='POST')return send({error:'POST required'},405);
  const x=await request.json(); const room=String(x.room||'').toUpperCase().trim();
  if(!/^[A-Z0-9_-]{3,24}$/.test(room))return send({error:'Room code must be 3-24 letters, numbers, _ or -'},400);
  const store=getStore({name:'smart-sprint-leaderboard',consistency:'strong'});
  const prefix=room+'/';
  if(x.action==='submit'){
   const team=String(x.team||'').trim(); const token=String(x.token||''); const score=x.score;
   if(!/^[\p{L}\p{N} ._-]{2,36}$/u.test(team)||!/^[a-f0-9-]{36}$/i.test(token)||!Number.isInteger(score)||score<0||score>25)return send({error:'Invalid team, token or score'},400);
   const key=prefix+team.toLowerCase().replace(/[^a-z0-9]/g,'_')+'_'+token;
   const old=await store.get(key,{type:'json'});
   await store.setJSON(key,{team,score:Math.max(score,old?.score||0),updated:Date.now()});
   return send({ok:true});
  }
  if(x.action==='list'){
   const result=await store.list({prefix}); const entries=await Promise.all(result.blobs.slice(0,200).map(async b=>store.get(b.key,{type:'json'})));
   const byTeam=new Map(); for(const e of entries){if(!e)continue;const k=e.team.toLowerCase();if(!byTeam.has(k)||e.score>byTeam.get(k).score)byTeam.set(k,e)}
   const teams=[...byTeam.values()].sort((a,b)=>b.score-a.score||a.team.localeCompare(b.team)).map(({team,score})=>({team,score}));return send({teams});
  }
  return send({error:'Unknown action'},400);
 }catch(e){console.error(e);return send({error:'Service temporarily unavailable'},500)}
};
