import { LIMITS, read } from '../../engine/check';
import type { Exercise } from '../../engine/types';

/** A whole lab fits into a link, so sharing needs no server. */
export async function pack(e: Exercise): Promise<string> {
  const stream = new Blob([JSON.stringify(e)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function unpack(text: string): Promise<Exercise> {
  let json = '';
  try {
    const bytes = Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const decoder = new TextDecoder();
    for (let size = 0; ;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > LIMITS.bytes) throw new Error('too large');
      json += decoder.decode(value, { stream: true });
    }
    json = JSON.stringify(JSON.parse(json));
  } catch { throw { key: 'format' }; }
  return read(JSON.parse(json));
}
export function parse(text: string): Exercise {
  if (text.length > LIMITS.bytes) throw { key: 'format' };
  let x: unknown;
  try { x = JSON.parse(text); } catch { throw { key: 'format' }; }
  return read(x);
}

export function remember(key: string, value: unknown): void { try { localStorage.setItem(`range-${key}`, JSON.stringify(value)); } catch { /* Nothing depends on it. */ } }
export function recall<T>(key: string): T | null { try { return JSON.parse(localStorage.getItem(`range-${key}`) ?? 'null') as T | null; } catch { return null; } }
