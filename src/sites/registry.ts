import { hdiItaliaBitsModule } from './hditaliabits/module';
import { clubNewsModule } from './clubnews/module';
import { ctrlHitsModule } from './ctrlhits/module';
import { mondowarezzModule } from './mondowarezz/module';
import { lostPlanetModule } from './lostplanet/module';
import { oltreIlParadisoModule } from './oltreilparadiso/module';
import { ddlItaliaModule } from './ddlitalia/module';
import type { SearchProvider, SiteModule } from './contracts';
import { laForestaModule } from './laforestaincantata/module';
import { titanHdModule } from './titanhd/module';

export const siteModules: readonly SiteModule[] = [titanHdModule, laForestaModule, ddlItaliaModule, oltreIlParadisoModule,
  clubNewsModule, ctrlHitsModule, mondowarezzModule, lostPlanetModule, hdiItaliaBitsModule];

export function resolveArticleModule(
  url: string,
  modules: readonly SiteModule[] = siteModules,
): SiteModule | null {
  const matches = modules.filter((module) => {
    try { return module.article?.matches(url) === true; } catch { return false; }
  });
  return matches.length === 1 ? matches[0]! : null;
}

export function listSearchProviders(
  modules: readonly SiteModule[] = siteModules,
): readonly SearchProvider[] {
  return modules.flatMap((module) => module.search ? [module.search] : module.definition.capabilities.search ? [{
    siteId: module.definition.siteId,
    search: async (query, read, onProgress) => {
      const { searchSite } = await import('../search/providers');
      return searchSite(module.definition.siteId, query, read, onProgress);
    },
  } satisfies SearchProvider] : []);
}

