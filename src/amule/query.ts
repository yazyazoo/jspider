import type {AmuleQuery} from './contracts';
import config from './config.json';
export function buildAmuleQuery(input:AmuleQuery):{query:string;type:string} {
  const title=input.title.trim();
  if(!title || title.length>200 || /[\r\n]/.test(title)) throw new Error('Inserisci un titolo valido o risolvi prima l’ID IMDb/TMDB.');
  if(input.year && !/^\d{4}$/.test(input.year)) throw new Error('Anno non valido.');
  if(input.mediaKind!=='movie' && input.mediaKind!=='tv') throw new Error('Tipo di contenuto aMule non valido.');
  if(input.season!==undefined && (!Number.isSafeInteger(input.season)||input.season<1)) throw new Error('Stagione non valida.');
  const manual=input.queryText?.trim();
  if(manual!==undefined&&(!manual||manual.length>200))throw new Error('Inserisci una ricerca aMule valida.');
  const parts=manual?[manual]:[title];if(!manual&&input.year)parts.push(input.year);
  if(input.mediaKind==='tv'&&input.season!==undefined)parts.push('S'+String(input.season).padStart(2,'0'));
  if(input.italianOnly)parts.push('ita');
  return {query:parts.join(' '),type:config.searchType};
}
