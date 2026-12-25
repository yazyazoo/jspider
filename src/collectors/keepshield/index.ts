import { registerPublicReader } from '../public-reader';
import { normalizeKeepshieldUrl, readKeepshieldLinks } from './protocol';

registerPublicReader('keepshield', 'KeepShield', normalizeKeepshieldUrl, readKeepshieldLinks);
