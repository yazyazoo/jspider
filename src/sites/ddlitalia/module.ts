import { requireSiteDefinition } from '../catalog';
import type { SiteModule } from '../contracts';
import { ddlItaliaAdapter } from './article';

export const ddlItaliaModule: SiteModule = {
  definition: requireSiteDefinition('ddlitalia'), article: ddlItaliaAdapter,
};
