import { registerPublicReader } from '../public-reader';
import { normalizeControlcUrl, readControlcLinks } from './protocol';

registerPublicReader('controlc', 'ControlC', normalizeControlcUrl, readControlcLinks);
