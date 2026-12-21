import {parseSearchSeason} from './season-input';
import type {GlobalQuery} from './contracts';
export type ConfirmedSearchTitle=Pick<GlobalQuery,'title'|'year'|'mediaKind'|'imdbId'>&{tmdbId?:number};
export type ResolvedSearchQuery=GlobalQuery&{tmdbId?:number};
export function readSearchQuery(root:Document,confirmed:ConfirmedSearchTitle|null):ResolvedSearchQuery {
 if(!confirmed)throw new Error('Convalida prima il titolo nella fase 1.');
 const field=(id:string)=>root.getElementById(id) as HTMLInputElement;
 const season=parseSearchSeason(field('season').value);
 const limit=Number(field('limit').value)||0;
 if(!Number.isFinite(limit)||limit<0||!field('limit').reportValidity())throw new Error('Verifica il limite bitrate.');
 const {title,year,mediaKind,tmdbId,imdbId}=confirmed;
 const siteField=root.getElementById('sites-search-query') as HTMLInputElement|null;
 const searchText=siteField?(siteField.value.trim()||[title,year].filter(Boolean).join(' ')):undefined;
 return {title,year,...(searchText?{searchText}:{}),mediaKind,...(tmdbId!==undefined?{tmdbId}:{}),...(imdbId?{imdbId}:{}),profile:field('profile').value as GlobalQuery['profile'],limitMbps:limit,...(season!==undefined?{season}:{})};
}
