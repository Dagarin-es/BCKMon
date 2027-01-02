import type { FastifyPluginAsync } from 'fastify';
import { allowedElementIds } from '../auth/access.js';
import { requireAuth } from '../auth/guard.js';
import { db, schema } from '../db/index.js';

const { elements } = schema;
const KEYS = ['uptime', 'mem.used', 'mem.usage', 'disk.usage', 'cpu.usage', 'temp.cpu', 'storage.total', 'storage.used', 'disk.size', 'disk.fs.used', 'disk.fs.total', 'disks.bad', 'disks.wear', 'disks.temp'];

type Metrics = { latest: (id: string, keys: string[]) => Record<string, { value: number }> };

/** Últimos valores de las métricas que alimentan el panel principal, solo de lo que el usuario puede ver. */
export function overviewFor(user: { id: string; role: string }, metrics: Metrics): Record<string, Record<string, number>> {
  const allowed = allowedElementIds(user);
  const out: Record<string, Record<string, number>> = {};
  for (const e of db.select().from(elements).all()) {
    if (!['node', 'vm', 'lxc', 'docker'].includes(e.kind) || e.missing || !e.monitored) continue;
    if (allowed !== null && !allowed.has(e.id)) continue;
    const o: Record<string, number> = {};
    for (const [k, v] of Object.entries(metrics.latest(e.id, KEYS))) o[k] = v.value;
    out[e.id] = o;
  }
  return out;
}

export const overviewRoutes: FastifyPluginAsync = async (app) => {
  app.get('/overview', { preHandler: requireAuth }, async (req) => ({ latest: overviewFor(req.user!, app.metrics), at: Math.floor(Date.now() / 1000) }));
};
