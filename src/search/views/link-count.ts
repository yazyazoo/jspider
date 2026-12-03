import { selectArchiveLinks } from '../../domain/archive-links';
import type { GlobalOffer } from '../contracts';
export function terabytezLinkCount(offer: GlobalOffer): number { return selectArchiveLinks(offer.variant.links, ['terabytez.org']).length; }
