import { requireSiteDefinition } from '../catalog';
import type { SiteModule } from '../contracts';
import { createDleAdapter } from '../dle/article';
import { parseHdiArticle } from './read';
import profile from './profile.json';

const definition = requireSiteDefinition('hditaliabits');
export const hdiItaliaBitsModule: SiteModule = {
  definition,
  article: createDleAdapter(definition, profile, parseHdiArticle),
};
