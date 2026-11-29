import { requireSiteDefinition } from '../catalog';
import type { SiteModule } from '../contracts';
import { createDleAdapter } from '../dle/article';
import profile from './profile.json';

const definition = requireSiteDefinition('ctrlhits');

export const ctrlHitsModule: SiteModule = {
  definition,
  article: createDleAdapter(definition, profile),
};
