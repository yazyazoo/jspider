export type SeasonKey=number|null;
export function seasonOf(value:unknown):SeasonKey {
  const season=value && typeof value==='object'?(value as {season?:unknown}).season:undefined;
  return typeof season==='number'&&Number.isInteger(season)&&season>=0?season:null;
}
export function availableSeasons(items:readonly unknown[]):SeasonKey[]{
  const seasons=[...new Set(items.map(seasonOf))];
  return seasons.some(season=>season!==null)?seasons.sort((a,b)=>a===null?1:b===null?-1:a-b):[];
}
export function seasonLabel(season:SeasonKey):string{return season===null?'Non identificata':'S'+String(season).padStart(2,'0');}

export function readSeasonExclusions(value:unknown):SeasonKey[]{
  if(value===undefined)return [];
  if(!Array.isArray(value)||value.some(season=>season!==null&&(typeof season!=='number'||!Number.isSafeInteger(season)||season<0)))throw new Error('Filtro stagioni non valido.');
  return [...new Set(value as SeasonKey[])];
}
