import {vi} from 'vitest';
/** Drives the real validation UI; engine-specific mocks keep their own API history. */
export async function confirmGlobalTitle(){
 const field=(id:string)=>document.getElementById(id) as HTMLInputElement;
 const original=chrome.runtime.sendMessage;
 const candidate={id:348,title:field('title').value,year:field('year').value,mediaKind:field('media-kind').value,overview:'Plot',poster:'',voteAverage:null,voteCount:0,url:'https://www.themoviedb.org/movie/348',imdbUrl:'https://www.imdb.com/title/tt0078748/'};
 chrome.runtime.sendMessage=(async(message:{action?:string})=>{
  if(message.action==='tmdb.search')return {ok:true,data:{method:'title',candidates:[candidate]}};
  if(message.action==='settings.get')return {ok:true,data:{mdblistConfigured:false,omdbConfigured:false,embyConfigured:false,embyBaseUrl:''}};
  if(message.action==='justwatch.lookup')return {ok:true,data:null};
  return original(message);
 }) as typeof chrome.runtime.sendMessage;
 try {
  (document.getElementById('search-form') as HTMLFormElement).requestSubmit();
  await vi.waitFor(()=>{if(!document.querySelector('#title-results .candidate-actions button'))throw Error('Waiting for title candidate');});
  (document.querySelector('#title-results .candidate-actions button') as HTMLButtonElement).click();
 }finally{chrome.runtime.sendMessage=original;}
}
