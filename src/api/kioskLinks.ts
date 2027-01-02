/**
 * Enlaces de kiosko desatendido. El código se enseña UNA vez al crearlo y en la BD solo queda su hash.
 * No abre sesión: solo sirve para leer lo que muestra ese kiosko (POST /api/kiosk-link/view). No caduca; se anula.
 */
import { createHash, randomBytes } from 'node:crypto';
import { getSetting, setSetting } from '../alerts/notify.js';

export interface KioskLink {
  id: string; userId: string; kind: 'panel' | 'group'; refId: string; name: string; security: boolean;
  hash: string; createdAt: number; lastUsedAt: number | null; lastIp: string | null;
}

const KEY = 'kiosk.links';
const hashOf = (t: string) => createHash('sha256').update(t).digest('hex');
const all = (): KioskLink[] => getSetting<KioskLink[]>(KEY) ?? [];
const save = (l: KioskLink[]) => setSetting(KEY, l);
const nowSec = () => Math.floor(Date.now() / 1000);

export const linksOf = (userId: string) => all().filter((l) => l.userId === userId).map(({ hash: _h, ...l }) => l);

export function createLink(data: Pick<KioskLink, 'userId' | 'kind' | 'refId' | 'name' | 'security'>): { id: string; token: string } {
  const token = 'pvk_' + randomBytes(24).toString('base64url');
  const link: KioskLink = { ...data, id: crypto.randomUUID(), hash: hashOf(token), createdAt: nowSec(), lastUsedAt: null, lastIp: null };
  save([...all(), link]);
  return { id: link.id, token };
}

export function findLink(token: string): KioskLink | null {
  const h = hashOf(token);
  return all().find((l) => l.hash === h) ?? null;
}

/** Última vez usado (como mucho una escritura por minuto). */
export function touchLink(id: string, ip: string) {
  const cur = all(), l = cur.find((x) => x.id === id);
  if (!l || (l.lastIp === ip && (l.lastUsedAt ?? 0) > nowSec() - 60)) return;
  l.lastUsedAt = nowSec();
  l.lastIp = ip;
  save(cur);
}

const remove = (match: (l: KioskLink) => boolean): boolean => {
  const cur = all(), next = cur.filter((l) => !match(l));
  if (next.length === cur.length) return false;
  save(next);
  return true;
};
export const deleteLink = (userId: string, id: string) => remove((l) => l.id === id && l.userId === userId);
export const deleteLinksTo = (kind: KioskLink['kind'], refId: string) => void remove((l) => l.kind === kind && l.refId === refId);
