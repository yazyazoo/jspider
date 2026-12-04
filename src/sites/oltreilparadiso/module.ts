import type { SiteModule } from '../contracts';
import { oltreIlParadisoAdapter } from './article';
import { definition } from './urls';
import searchConfiguration from './search.config.json';

export const oltreIlParadisoModule: SiteModule = { definition, article: oltreIlParadisoAdapter, searchConfiguration };
