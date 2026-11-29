import config from './config.json';
import { normalizeArchiveUrl } from '../../domain/archive-links';

export interface EncryptedPageLinks { keyHex: string; data: string }

export function readEncryptedPageLinks(document: Document): EncryptedPageLinks | null {
  const form = document.querySelector('#cnl_btn')?.closest('form');
  if (!form) return null;
  const value = form.getAttribute('onsubmit') ?? '';
  const match = value.match(/\bCNLPOP\(\s*['"][a-f0-9]+['"]\s*,\s*['"]([a-f0-9]{32})['"]\s*,\s*['"]([A-Za-z0-9+/=]+)['"]/i);
  if (!match || match[2]!.length > config.maxPayloadBytes * 2) {
    throw new Error('Filecrypt: formato dei dati cifrati non riconosciuto.');
  }
  return { keyHex: match[1]!, data: match[2]! };
}

export async function decryptPageLinks(payload: EncryptedPageLinks, subtle: SubtleCrypto = crypto.subtle): Promise<string[]> {
  if (!/^[a-f0-9]{32}$/i.test(payload.keyHex) || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload.data)
    || payload.data.length > config.maxPayloadBytes * 2) throw new Error('Filecrypt: dati cifrati non validi.');
  const keyBytes = Uint8Array.from(payload.keyHex.match(/../g)!, pair => parseInt(pair, 16));
  const encrypted = Uint8Array.from(atob(payload.data), character => character.charCodeAt(0));
  if (!encrypted.length || encrypted.length % 16 || encrypted.length > config.maxPayloadBytes) {
    throw new Error('Filecrypt: lunghezza dei dati cifrati non valida.');
  }
  const key = await subtle.importKey('raw', keyBytes, 'AES-CBC', false, ['encrypt', 'decrypt']);
  // The page uses zero padding. Append a synthetic PKCS#7 block for WebCrypto.
  const padding = new Uint8Array(await subtle.encrypt(
    { name: 'AES-CBC', iv: encrypted.slice(-16) }, key, new Uint8Array(0),
  ));
  const input = new Uint8Array(encrypted.length + padding.length);
  input.set(encrypted);
  input.set(padding, encrypted.length);
  const plain = await subtle.decrypt({ name: 'AES-CBC', iv: keyBytes }, key, input);
  const text = new TextDecoder('utf-8', { fatal: true }).decode(plain).replace(/[\x00-\x1f]+$/, '');
  const values = text.split(/[\r\n\x00]+/).map(value => value.trim()).filter(Boolean);
  if (values.length > config.maxLinks) throw new Error('Filecrypt: troppi link nel contenitore.');
  const links = [...new Set(values.map(normalizeArchiveUrl).filter((url): url is string => url !== null))];
  if (!links.length) throw new Error('Filecrypt non contiene link diretti Filestore o Terabytez supportati.');
  return links;
}
