import {describe,expect,it} from 'vitest';
import {hasVideoReleaseHint,hasVideoReport,isNonVideoPath} from '../../src/sites/video-scope';
describe('video scope evidence',()=>{
 it.each(['Titolo (2026) FullHD','Titolo (2026) Full HD'])('retains legacy FullHD evidence %s',label=>{
  expect(hasVideoReleaseHint(label)).toBe(true);
 });
 it('does not treat software that mentions video as a video report',()=>{
  expect(hasVideoReport('Software Video Encoder\nVersione 2026')).toBe(false);
  expect(hasVideoReport('General\nVideo\nFormat : AVC')).toBe(true);
 });
 it('excludes non-video root sections without banning matching words in video subgenres',()=>{
  expect(isNonVideoPath('/software/video/123-editor.html')).toBe(true);
  expect(isNonVideoPath('/film/giochi-di-ruolo/123-film.html')).toBe(false);
 });
});
