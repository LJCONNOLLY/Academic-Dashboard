// Password login. The access token is encrypted in the browser with a password
// only the owner knows. The result (login.json) is safe to publish only as far
// as the password is hard to guess, so the key is made deliberately slow.
import { WORDS } from './words.js';

const ROUNDS = 2000000;
const enc = new TextEncoder();
const LABEL = enc.encode('academic-dashboard-login-v1');
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
// The same password typed on different keyboards should match.
const clean = p => p.normalize('NFKC').trim().replace(/\s+/g, ' ');

async function keyFor(password, salt, rounds) {
  const raw = await crypto.subtle.importKey('raw', enc.encode(clean(password)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function lock(password, { token, owner, repo }) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await keyFor(password, salt, ROUNDS);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: LABEL }, key, enc.encode(JSON.stringify({ token, owner, repo })));
  return { login: 1, rounds: ROUNDS, salt: b64(salt), iv: b64(iv), data: b64(data) };
}

// Returns { token, owner, repo }, or null if the password is wrong.
export async function unlock(password, box) {
  const key = await keyFor(password, unb64(box.salt), box.rounds);
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv), additionalData: LABEL }, key, unb64(box.data));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch { return null; }
}

export const isBox = b => !!b && b.login === 1 && b.rounds >= 600000 && b.rounds <= 10000000 && ['salt', 'iv', 'data'].every(k => typeof b[k] === 'string');

export async function savedLogin() {
  try {
    const res = await fetch('login.json', { cache: 'no-cache' });
    const box = res.ok ? await res.json() : null;
    return isBox(box) ? box : null;
  } catch { return null; }
}

export function suggest(count = 6) {
  const pick = crypto.getRandomValues(new Uint16Array(count));
  return [...pick].map(n => WORDS[n % WORDS.length]).join(' '); // 65536 divides evenly by 2048
}

export const MIN_LENGTH = 12;
// A plain hint, not a guarantee: long and wordy is good, "Word1234!" is not.
export function weakness(password) {
  const p = clean(password);
  if (p.length < MIN_LENGTH) return `Use at least ${MIN_LENGTH} characters.`;
  if (/^[A-Za-z]+[\d\W_]*$/.test(p) && !/\s/.test(p) && p.length < 24) return 'One word followed by numbers or symbols is a common pattern, so this could be guessed.';
  if (p.split(' ').length < 5 && p.length < 20) return 'This could be guessed. A longer password with several unrelated words is much safer.';
  return '';
}
