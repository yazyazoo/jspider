import { describe, expect, it } from 'vitest';
import { hasMdAudioTag } from '../src/search/audio-md';

describe('MD audio release tags', () => {
  it.each([
    ['Film (2024) ITA MD 1080p WEBRip AC3', 'Film'],
    ['Film.MD.1080p.WEB-DL.AC3', 'Film'],
    ['Film.S02E03.1080p.WEB-DL.ITA-MD.AC3', 'Film'],
    ['Alternate.Title.2024.1080p.WEBRip.[MD].AC3', 'Film'],
    ['Alternate Title WEB-DL MD', 'Film'],
    ['Alternate Title ITA MD 1080p', 'Film'],
    ['Film AC-3 MD', 'Film'],
    ['House.M.D.S01E02.1080p.ITA.MD.AC3', 'House MD'],
  ])('recognizes the release tag in %s', (release, title) => {
    expect(hasMdAudioTag(release, title)).toBe(true);
  });

  it.each([
    ['House.M.D.S01E02.1080p.WEB-DL.AC3', 'House M.D.'],
    ['House.MD.S01E02.1080p.ITA.AC3', 'House M.D.'],
    ['2024 MD Stories (2025) 1080p AC3', '2024 MD Stories'],
    ['2024 MD Stories (2025) 1080p AC3', 'Film'],
    ['Alternate.MD.Stories.2024.1080p.AC3', 'Film'],
    ['Film.MD.Stories.2024.1080p.AC3', 'Film'],
    ['Film.2024.1080p.ITA.AC3-AMDRip', 'Film'],
    ['Film.2024.1080p.ITA.AC3', 'Film'],
  ])('keeps the title or ordinary codec in %s', (release, title) => {
    expect(hasMdAudioTag(release, title)).toBe(false);
  });
});
