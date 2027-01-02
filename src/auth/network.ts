import { BlockList, isIP } from 'node:net';

/** Redes privadas: casa, oficina y VPN (WireGuard usa las de siempre; Tailscale usa 100.64.0.0/10). */
const PRIVATE: [string, number, 'ipv4' | 'ipv6'][] = [
  ['127.0.0.0', 8, 'ipv4'], ['10.0.0.0', 8, 'ipv4'], ['172.16.0.0', 12, 'ipv4'], ['192.168.0.0', 16, 'ipv4'],
  ['169.254.0.0', 16, 'ipv4'], ['100.64.0.0', 10, 'ipv4'], ['::1', 128, 'ipv6'], ['fc00::', 7, 'ipv6'], ['fe80::', 10, 'ipv6'],
];
const list = new BlockList();
for (const [net, bits, fam] of PRIVATE) list.addSubnet(net, bits, fam);

export function isLocalIp(ip: string): boolean {
  const v = isIP(ip);
  // BlockList ya reconoce las IPv4 escritas como ::ffff:a.b.c.d
  return v !== 0 && list.check(ip, v === 4 ? 'ipv4' : 'ipv6');
}

/**
 * Proxys de los que se acepta X-Forwarded-For. Por defecto, los de redes privadas.
 * TRUST_PROXY (direcciones o redes separadas por comas) lo cambia, p. ej. si el proxy está en otra red.
 */
export function trustedProxies(env?: string): string[] {
  const own = (env ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  return own.length ? own : PRIVATE.map(([net, bits]) => `${net}/${bits}`);
}
