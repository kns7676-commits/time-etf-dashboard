import {readFile} from 'node:fs/promises';
export async function readCollectionStatus(file){
 try{return JSON.parse(await readFile('state/'+file,'utf8'));}catch(e){if(e.code==='ENOENT')return {};throw e;}
}
export function excludeFailedHoldings(history,failures=[]){
 const codes=new Set(failures.map(f=>f.code||f.name?.match(/^TIME (\d+)$/)?.[1]).filter(Boolean));
 const names=new Set(failures.map(f=>f.name));
 return history.map(d=>({...d,products:Object.fromEntries(Object.entries(d.products).filter(([code,p])=>!codes.has(code)&&!names.has(p.name)))})).filter(d=>Object.keys(d.products).length);
}
