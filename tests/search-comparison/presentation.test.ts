// @vitest-environment jsdom
import {expect,it} from 'vitest';
import {renderComparisonPanel} from '../../src/search/comparison/presentation';
import {analyzeComparison} from '../../src/search/comparison/model';
import {parseTechnicalReport} from '../../src/domain/technical';
import type {GlobalOffer,GlobalSearchState} from '../../src/search/contracts';
it('explains that missing reference video average prevents automatic comparison rather than blocking search',()=>{
 document.body.innerHTML='<section id="comparison"><p data-comparison-status></p><p data-comparison-progress></p><ul data-comparison-slots></ul><p data-comparison-errors></p><button data-comparison-use></button><button data-comparison-originals></button><button data-comparison-stop></button></section>';
 const current:GlobalOffer={id:'current',siteId:'oltreilparadiso',siteName:'Oltre il Paradiso',articleUrl:'https://oltreilparadiso.link/film/1-homebound.html',sourceKey:'current',snapshot:{title:'Homebound',year:'2025',mediaKind:'movie',imdbId:''},host:'available',variant:{key:'current',packageName:'Homebound',password:'',links:['https://terabytez.org/abcdefghijkl/film.rar'],linksLoaded:true,technical:{...parseTechnicalReport(''),resolution:1080,overallBitrate:10.4e6,width:1920}}};
 const state:GlobalSearchState={id:'search1',query:{title:'Homebound',year:'2025',mediaKind:'movie',profile:'4k1080',limitMbps:0},comparison:{reference:[current],attempts:{}},done:true,sites:[{siteId:'oltreilparadiso',siteName:'Oltre il Paradiso',status:'complete',offers:[current]}]};
 const root=document.getElementById('comparison')!;
 renderComparisonPanel(root,state,analyzeComparison(state),false);
 expect(root.querySelector('[data-comparison-progress]')!.textContent!.toLowerCase()).toContain('bitrate video');
 expect(root.querySelector('[data-comparison-progress]')!.textContent).toContain('manual');
 expect(root.querySelector('[data-comparison-progress]')!.textContent).not.toContain('consumare crediti');
});
