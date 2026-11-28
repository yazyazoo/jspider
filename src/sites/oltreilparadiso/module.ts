import type { SiteModule } from '../contracts';
import { oltreIlParadisoAdapter } from './article';
import { definition } from './urls';

export const oltreIlParadisoModule: SiteModule = { definition, article: oltreIlParadisoAdapter };
