import { requireSiteDefinition } from '../catalog';
import type { SiteModule } from '../contracts';
import { createDleAdapter } from '../dle/article';
import profile from './profile.json';

const definition = requireSiteDefinition('mondowarezz');

export const mondowarezzModule: SiteModule = {
  definition,
  article: createDleAdapter(definition, profile),
};
