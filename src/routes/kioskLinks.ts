import { and, eq } from 'drizzle-orm';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import QRCode from 'qrcode';
import { z } from 'zod';
import { isDeviceSession } from '../api/devices.js';
import { createLink, deleteLink, findLink, linksOf, touchLink } from '../api/kioskLinks.js';
import { audit } from '../auth/audit.js';
import { requireAuth } from '../auth/guard.js';
import { isLocalIp } from '../auth/network.js';
import { csBrief } from '../crowdsec/monitor.js';
import { db, schema } from '../db/index.js';
import { EDITION } from '../edition.js';
import { VERSION } from '../version.js';
import { listAlerts } from './alerts.js';
import { publicUser } from './auth.js';
import { buildTree, type TreeNode } from './elements.js';
import { kioskShape } from './kiosks.js';
import { overviewFor } from './overview.js';

const { kiosks, kioskGroups, users } = schema;
type User = typeof users.$inferSelect;

/** Panel o grupo del dueño, con los pasos que hay que reproducir. null si ya no existe. */
function target(userId: string, kind: 'panel' | 'group', refId: string) {
  const panelOf = (id: string) => db.select().from(kiosks).where(and(eq(kiosks.id, id), eq(kiosks.userId, userId))).get();
  const clean = (k: NonNullable<ReturnType<typeof panelOf>>) => {
    const { devices: _d, ...s } = kioskShape(k, userId);
    return s;
  };
  if (kind === 'panel') {
    const k = panelOf(refId);
    return k ? { name: k.name, fx: 0, fxKind: 'none', steps: [{ secs: 15, kiosk: clean(k) }] } : null;
  }
  const g = db.select().from(kioskGroups).where(and(eq(kioskGroups.id, refId), eq(kioskGroups.userId, userId))).get();
  if (!g) return null;
  const steps = (g.items as { kioskId: string; secs: number }[]).flatMap((i) => {
    const k = panelOf(i.kioskId);
    return k ? [{ secs: i.secs, kiosk: clean(k) }] : [];
  });
  return { name: g.name, fx: g.fx ?? 2, fxKind: g.fxKind ?? 'pixels', steps };
}

/**
 * Árbol recortado para una pantalla sin sesión: sin IPs, errores ni versiones. El detalle (indicadores, copia) solo de
 * lo que está puesto en el kiosko; del resto, lo justo para la banda de problemas (nombre, estado y estado de la copia).
 */
function publicTree(tree: TreeNode[], detail: (id: string) => boolean): unknown[] {
  return tree.map((n) => {
    const full = detail(n.id);
    const i = (n.info ?? {}) as Record<string, unknown>;
    const b = n.backup as Record<string, unknown> | undefined;
    return {
      id: n.id, kind: n.kind, name: n.name, status: n.status, monitored: n.monitored, missing: n.missing, accessible: n.accessible, origin: n.origin,
      info: full ? { cpuCores: i.cpuCores, memoryTotal: i.memoryTotal, diskTotal: i.diskTotal, fileCheck: i.fileCheck } : undefined,
      backup: b ? (full ? { state: b.state, lastOkAt: b.lastOkAt, lastOkSize: b.lastOkSize, message: b.message } : { state: b.state }) : undefined,
      server: n.server ? { status: (n.server as { status: string }).status } : undefined,
      children: publicTree(n.children, detail),
    };
  });
}

function view(app: { metrics: Parameters<typeof overviewFor>[1] }, user: User, t: NonNullable<ReturnType<typeof target>>, security: boolean) {
  const tiles = t.steps.flatMap((s) => s.kiosk.layout);
  const ids = new Set(tiles.filter((x) => !x.type).map((x) => x.elementId));
  // Las fichas de resumen de copias enseñan todas las copias que ve el dueño
  const allBackups = tiles.some((x) => x.type === 'backups' || x.type === 'bkstatus');
  const full = buildTree(user);
  const backupIds = new Set<string>();
  const walk = (l: TreeNode[]) => { for (const n of l) { if (n.backup) backupIds.add(n.id); walk(n.children); } };
  walk(full);
  const tree = publicTree(full, (id) => ids.has(id) || (allBackups && backupIds.has(id)));
  const latest = Object.fromEntries(Object.entries(overviewFor(user, app.metrics)).filter(([id]) => ids.has(id)));
  const cs = security && EDITION === 'pvemon' && user.role === 'admin';
  // De los avisos solo viajan el nombre y la regla; los de seguridad pueden llevar direcciones IP y se resumen
  const active = listAlerts(user).active.filter((a) => a.kind !== 'crowdsec' || cs).map((a) => ({
    elementId: a.elementId, elementName: a.elementName, kind: a.kind, ruleName: a.kind === 'crowdsec' ? 'Aviso de seguridad activo' : a.ruleName,
  }));
  return { tree, latest, active, cs: cs ? csBrief() : null };
}

export const kioskLinkRoutes: FastifyPluginAsync = async (app) => {
  /** Los enlaces se gestionan entrando con contraseña, nunca desde un dispositivo emparejado. */
  const own = async (req: FastifyRequest, reply: FastifyReply) => {
    await requireAuth(req, reply);
    if (reply.sent) return;
    if (isDeviceSession(req.sessionId)) return reply.code(403).send({ error: 'Esto solo se puede hacer entrando con tu contraseña' });
  };

  app.get('/kiosk-links', { preHandler: own }, async (req) => ({ links: linksOf(req.user!.id) }));

  const createBody = z.object({ kind: z.enum(['panel', 'group']), id: z.string().min(1).max(80), security: z.boolean().optional(), origin: z.string().url().max(200) });
  app.post('/kiosk-links', { preHandler: own, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req, reply) => {
    const b = createBody.safeParse(req.body);
    if (!b.success || !/^https?:$/.test(new URL(b.data.origin).protocol)) return reply.code(400).send({ error: 'Datos no válidos' });
    const user = req.user!;
    if (b.data.security && (user.role !== 'admin' || EDITION !== 'pvemon')) return reply.code(400).send({ error: 'La ficha de Seguridad solo la puede poner un administrador en PVEMon' });
    const t = target(user.id, b.data.kind, b.data.id);
    if (!t) return reply.code(404).send({ error: 'No encontrado' });
    if (linksOf(user.id).length >= 20) return reply.code(400).send({ error: 'Máximo 20 enlaces por usuario' });
    const { id, token } = createLink({ userId: user.id, kind: b.data.kind, refId: b.data.id, name: t.name, security: !!b.data.security });
    audit(user.id, 'kiosk.link.create', t.name, { security: !!b.data.security });
    // Tras la #: el navegador no envía el código al servidor ni queda en los registros del proxy
    const link = `${new URL(b.data.origin).origin}/#/k/${token}`;
    return { id, link, svg: await QRCode.toString(link, { type: 'svg', margin: 1 }) };
  });

  app.delete('/kiosk-links/:id', { preHandler: own }, async (req, reply) => {
    const { id } = z.object({ id: z.string().max(64) }).parse(req.params);
    if (!deleteLink(req.user!.id, id)) return reply.code(404).send({ error: 'No encontrado' });
    audit(req.user!.id, 'kiosk.link.delete', id);
    return { ok: true };
  });

  /** Lo único que puede hacer una pantalla con el enlace: leer su kiosko. Solo desde red local o VPN. */
  app.post('/kiosk-link/view', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (req, reply) => {
    if (!isLocalIp(req.ip)) return reply.code(403).send({ error: 'Este enlace solo funciona desde la red local o la VPN', ip: req.ip });
    const b = z.object({ token: z.string().max(100) }).safeParse(req.body);
    const link = b.success ? findLink(b.data.token) : null;
    const user = link ? db.select().from(users).where(eq(users.id, link.userId)).get() : null;
    const t = link && user && !user.disabled ? target(user.id, link.kind, link.refId) : null;
    if (!link || !user || !t) return reply.code(401).send({ error: 'Este enlace de kiosko ya no es válido' });
    touchLink(link.id, req.ip);
    reply.header('Cache-Control', 'no-store');
    return { v: VERSION, lang: user.lang, palette: publicUser(user).palette, group: { fx: t.fx, fxKind: t.fxKind }, steps: t.steps, ...view(app, user, t, link.security) };
  });
};
