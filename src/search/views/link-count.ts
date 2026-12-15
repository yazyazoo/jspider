import { ARCHIVE_HOSTS, selectArchiveLinks } from '../../domain/archive-links';
import type { GlobalOffer } from '../contracts';
export function archiveLinkCount(offer: GlobalOffer): number { return selectArchiveLinks(offer.variant.links, ARCHIVE_HOSTS).length; }
