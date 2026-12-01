import {expect,it} from 'vitest';
import {sortProwlarrResults} from '../../src/prowlarr/sorting';
import type {ProwlarrRelease} from '../../src/prowlarr/contracts';
const rows:ProwlarrRelease[]=[
 {title:'Film 10',indexer:'Zulu',size:1024**3,seeders:100,publishDate:'2026-01-02T10:00:00Z',infoUrl:''},
 {title:'Film 2',indexer:'Alpha',size:900*1024**2,seeders:9,publishDate:'2025-12-31T10:00:00Z',infoUrl:''},
 {title:'film 3',indexer:'Beta',size:null,seeders:null,publishDate:'',infoUrl:''},
];
it('sorts name naturally and indexer alphabetically in both directions',()=>{
 expect(sortProwlarrResults(rows,{column:'title',direction:'ascending'}).map(r=>r.title)).toEqual(['Film 2','film 3','Film 10']);
 expect(sortProwlarrResults(rows,{column:'title',direction:'descending'}).map(r=>r.title)).toEqual(['Film 10','film 3','Film 2']);
 expect(sortProwlarrResults(rows,{column:'indexer',direction:'ascending'}).map(r=>r.indexer)).toEqual(['Alpha','Beta','Zulu']);
 expect(sortProwlarrResults(rows,{column:'indexer',direction:'descending'}).map(r=>r.indexer)).toEqual(['Zulu','Beta','Alpha']);
});
it.each(['size','seeders','publishDate'] as const)('compares raw %s values and keeps missing values last in both directions',column=>{
 expect(sortProwlarrResults(rows,{column,direction:'ascending'}).map(r=>r.title)).toEqual(['Film 2','Film 10','film 3']);
 expect(sortProwlarrResults(rows,{column,direction:'descending'}).map(r=>r.title)).toEqual(['Film 10','Film 2','film 3']);
});
it('preserves API order without a sort and stable ties without mutating the source',()=>{
 const copy=JSON.stringify(rows);expect(sortProwlarrResults(rows,null)).toEqual(rows);
 const ties=[{...rows[0]!,seeders:5},{...rows[1]!,seeders:5}];
 expect(sortProwlarrResults(ties,{column:'seeders',direction:'descending'}).map(r=>r.title)).toEqual(['Film 10','Film 2']);expect(JSON.stringify(rows)).toBe(copy);
});
