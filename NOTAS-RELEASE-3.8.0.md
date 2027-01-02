# PVEMon + BCKMon 3.8.0 (Atalaya sigue en 1.1.1)

## Español
- **Kiosko desatendido:** en Kioscos → «Enlace desatendido» → «Crear enlace». Ábrelo en la pantalla y ponlo como página de inicio. Solo lectura, solo red local o VPN, sin caducidad; se anula en «Enlaces desatendidos».
- **CrowdSec en ese enlace:** desactivado salvo que marques la casilla (solo administrador en PVEMon, sin direcciones IP).
- **Corrección de seguridad:** antes el servidor se fiaba de cualquier `X-Forwarded-For`, así que se podía saltar el límite de intentos por IP. Ahora solo de proxys en redes privadas (incluida 100.64.0.0/10).
- **Logo de DagaLab:** abre https://dagalab.es/.
- **Dependencias:** `glob` actualizado por un aviso de seguridad (npm audit: 0 vulnerabilidades); `imapflow`, `mailparser` y `tsx` al día dentro de su versión.
- Sin migraciones de base de datos.

**Ojo al actualizar:** si Nginx Proxy Manager llega a PVEMon desde una IP pública, añade `TRUST_PROXY=<su IP>` al `.env`. Con Cloudflare delante de NPM, PVEMon verá la IP de Cloudflare salvo que NPM envíe la del visitante.

**Para comprobar en tu red:** crea un enlace, ábrelo en la pantalla y mira en «Enlaces desatendidos» desde qué IP llega: debe ser la de la pantalla, no la del proxy. Abre el mismo enlace con el móvil en datos y sin VPN: debe rechazarlo.

**Sin verificar:** tu Nginx Proxy Manager, la VPN y la pantalla reales; se ha probado con datos simulados y cabeceras de proxy simuladas.

## English
- **Unattended kiosk:** Kiosks → “Unattended link” → “Create link”. Open it on the screen and set it as the start page. Read-only, local network or VPN only, no expiry; revoke it under “Unattended links”.
- **CrowdSec on that link:** off unless you tick the box (administrator in PVEMon only, no IP addresses).
- **Security fix:** the server used to trust any `X-Forwarded-For`, so the per-IP attempt limit could be bypassed. Now only proxies on private networks are trusted (including 100.64.0.0/10).
- **DagaLab logo:** opens https://dagalab.es/.
- **Dependencies:** `glob` updated for a security advisory; `imapflow`, `mailparser` and `tsx` updated.
- No database migrations.

**When updating:** if your reverse proxy reaches PVEMon from a public IP, set `TRUST_PROXY=<its IP>` in `.env`.

**Not verified:** a real reverse proxy, VPN and screen; tested with simulated data and proxy headers.
