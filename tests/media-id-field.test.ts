// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import sidebar from '../src/sidebar/sidebar.html?raw';
import globalMarkup from '../src/search/search.html?raw';
import {createMediaIdField} from '../src/ui/media-id-field';
const candidate={id:42,title:'Resolved',year:'2025',mediaKind:'tv' as const,overview:'Plot',poster:'',voteAverage:null,voteCount:0,url:'https://www.themoviedb.org/tv/42',imdbUrl:''};
describe.each([['sidebar',sidebar,'kind'],['global',globalMarkup,'media-kind']])('ID field in %s',(name,markup,kindId)=>{
 function setup(){
  document.documentElement.innerHTML=markup;
  const fields={form:document.getElementById('search-form') as HTMLFormElement,title:document.getElementById('title') as HTMLInputElement,
   year:document.getElementById('year') as HTMLInputElement,kind:document.getElementById(kindId) as HTMLSelectElement,identifier:document.getElementById('media-id') as HTMLInputElement};
  return {fields,controller:createMediaIdField(fields)};
 }
 it('places the ID field beside the search buttons and permits ID-only lookup',()=>{
  const {fields,controller}=setup();
  expect(fields.identifier.closest('.metadata-search')?.querySelector('button')).not.toBeNull();
  fields.identifier.value='https://www.themoviedb.org/tv/42';fields.identifier.dispatchEvent(new Event('input'));
  expect(fields.title.required).toBe(false);expect(fields.form.noValidate).toBe(true);
  expect(controller.read('title')).toMatchObject({title:'',year:'',identifier:fields.identifier.value});
  controller.apply(candidate);
  expect([fields.title.value,fields.year.value,fields.kind.value]).toEqual(['Resolved','2025','tv']);
 });
 it('keeps ordinary title searches and ignores stale text for explicit IDs',()=>{
  const {fields,controller}=setup();fields.title.value='Old title';fields.year.value='oops';fields.kind.value='movie';
  fields.identifier.value='tt1234567';controller.sync();
  expect(controller.read('auto','tt9999999')).toMatchObject({title:'',year:'',identifier:'tt1234567'});
  fields.identifier.value='';controller.sync();fields.year.value='2024';
  expect(fields.title.required).toBe(true);
  expect(controller.read('title')).toMatchObject({title:'Old title',year:'2024',imdbId:'',mode:'title'});
 });
});
