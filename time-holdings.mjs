import {sourceDate} from './bio-holdings.mjs';

const clean=s=>s.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').trim().replace(/\s+/g,' ');
export async function fetchTime(request,code,today,pause=()=>new Promise(r=>setTimeout(r,1800))){
 const base='https://timeetf.co.kr/m11_view.php?idx='+code;
 let wanted;
 for(;;){
  const html=await request(base+(wanted?'&pdfDate='+wanted:''),'text');
  const name=clean(html.match(/class="prdName"[^>]*>([\s\S]*?)<\/div>/i)?.[1]||'');
  const section=html.split('id="constituentItems"')[1]||'';
  const date=sourceDate(section.match(/id="pdfDate"[^>]*value="([\d-]+)"/)?.[1]);
  if(!name||date>today||date!== (wanted||date)||Date.parse(today)-Date.parse(date)>7*86400000)throw Error('Invalid TIME product or date: '+date);
  const body=section.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i)?.[1];
  if(body===undefined)throw Error('TIME holdings table missing');
  if(!body.trim()){
   wanted=new Date(Date.parse(date)-86400000).toISOString().slice(0,10);
   if(Date.parse(today)-Date.parse(wanted)>7*86400000)throw Error('TIME holdings empty through '+date);
   await pause();
   continue;
  }
  const rows=[...body.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>{
   const c=[...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(x=>clean(x[1]));
   if(c.length!==5||!c[1]||!c[4]||!Number.isFinite(Number(c[4].replaceAll(',',''))))throw Error('Invalid TIME holding on '+date);
   return {code:c[0]||c[1],name:c[1],weight:Number(c[4].replaceAll(',',''))};
  });
  if(rows.length<5)throw Error('Incomplete TIME holdings on '+date);
  return {name,date,rows:rows.sort((a,b)=>b.weight-a.weight)};
 }
}
