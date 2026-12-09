import {vi} from 'vitest';
/** Drives the real validation UI; engine-specific mocks keep their own API history. */
export async function confirmGlobalTitle(){
 const field=(id:string)=>document.getElementById(id) as HTMLInputElement;
 const original=chrome.runtime.sendMessage;
 const candidate={id:348,title:field('title').value,year:field('year').value,mediaKind:field('media-kind').value,overview:'Plot',poster:'',voteAverage:null,voteCount:0,url:'https://www.themoviedb.org/movie/348',imdbUrl:''};
 chrome.runtime.sendMessage=(async(message:{action?:string})=>message.action==='tmdb.search'?{ok:true,data:{method:'title',candidates:[candidate]}}:original(message)) as typeof chrome.runtime.sendMessage;
 try {
  (document.getElementById('search-form') as HTMLFormElement).requestSubmit();
  await vi.waitFor(()=>{if(!document.querySelector('#title-results .candidate-actions button'))throw Error('Waiting for title candidate');});
  (document.querySelector('#title-results .candidate-actions button') as HTMLButtonElement).click();
 }finally{chrome.runtime.sendMessage=original;}
}
