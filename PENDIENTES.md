# PENDIENTES (PVEMon + BCKMon + Atalaya)

Solo se genera versión cuando Daniel dice «genera». Al publicar, vaciar lo hecho.

## Estado (02/01/2027)
- Web y manuales actualizados (sin versión nueva): firma DagaLab en la portada, contacto y soporte centinela@dagalab.es, capturas sin efectos CSS, botones de descarga del manual. Falta que Daniel mire el PDF en Vista Previa del Mac.
- Generada la 3.7.1 con Atalaya 1.1.1. Falta probar en el móvil: ↻ (círculo en el widget, sin ventana), tarjeta sin VPN, elegir letra, menú en el móvil corto.
- Visto en su móvil (27/12): el widget 1.1.0 se ve bien, con temperatura.
- Instalada y probada antes: 3.4.0, manuales subidos, CrowdSec con su LAPI real.
- `actualizar.sh`: sube todo a GitHub sin preguntar; probado solo en simulación con repositorios locales.

- Generada la 3.8.0 (02/01/2027): enlace de kiosko desatendido, `trustProxy` limitado y enlace de DagaLab. Falta probar en real: el enlace en la pantalla (la IP que aparece debe ser la suya) y que se rechaza sin VPN. Al instalarla, `dagarin.es/dagalab` ya no se usa desde la app.

## Por hacer
- **`actualizar.sh` rechaza el push** (02/01/2027) si GitHub tiene commits que el clon local no tiene (pasa tras cada «actualiza la web»): hace `fetch` pero no se pone al día antes del commit. Arreglo a mano: `git fetch && git reset --hard origin/main` en los dos clones. Falta corregir el script, sin que un zip antiguo pise cambios más nuevos.
- **`repo-bckmon/` no está en GitHub** (el script la borra antes de subir): un zip montado desde el repositorio sale sin ella y falla la subida de BCKMon. Al montar el zip hay que incluirla, o guardarla en el repositorio.
- **Avisos solo por Telegram** (decidido): Atalaya no tendrá notificaciones propias.
- **Asistente de formatos de correo (3.0.0)**: solo entiende palabras y frases sueltas; los correos cuyo resultado sale de una tabla siguen necesitando el formulario manual. La fecha de la copia es siempre la del correo.
- **Avisos de imágenes Docker**: vigilar con el uso real (registros con límite 429, registros privados, contenedores fijados por digest).
- **Atalaya**: lo que salga del uso diario (siguiente: 1.1.2). Descargas tipo blob no soportadas.

## Aparcado / descartado
- Descartado: WireGuard integrado en Atalaya (basta el aviso «¿Tienes conectado el móvil a la VPN?»).
- Aparcado: «Centinela» es solo una referencia en las webs y apps (no será dominio ni organización): comprobación de nombre descartada.
- Al publicar cada versión: `CLAUDE.md` y `PENDIENTES.md` (vaciado de lo hecho) van en la raíz del zip, junto a `package.json`.
