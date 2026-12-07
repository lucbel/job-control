# Plan técnico de job-control (resumen)

Resumen del plan técnico completo, escrito el 7 de diciembre de 2026. La versión completa y comentable vive en el documento de Claude Docs del proyecto.

## Decisiones confirmadas

- Multiusuario con registro abierto: verificación de email, captcha (Cloudflare Turnstile), límite de altas por IP, rol `admin`, RGPD (privacidad, exportar y borrar cuenta).
- Servidor propio: Ubuntu, 32 GB de RAM, Nginx 1.24 ya sirviendo otras apps en 80/443, Docker 29.6.2 y Compose v5.3.1. Puerto 3000 libre. Ya existe un PostgreSQL del sistema en 127.0.0.1:5432, así que el de job-control va en Docker sin publicar puerto.
- DNS en GoDaddy: registro A `job-control` creado a mano.
- Correo saliente desde jobcontrol@moifi.com por el servidor de correo propio (587, STARTTLS). Revisar SPF, DKIM, DMARC y PTR.
- Proxy: Nginx en el host + Certbot, hacia `127.0.0.1:3000`.

## Stack

Next.js (App Router) + TypeScript, Tailwind + shadcn/ui, PostgreSQL 17, Drizzle ORM, Better Auth, Zod, Docker Compose (app + db).

## Modelo de datos (núcleo)

Enums: `process_status` (guardada, aplicada, en revisión, entrevistando, prueba técnica, oferta recibida, negociando, contratado, rechazado, retirado, oferta cerrada), `contract_type` (freelance, contract), `contract_time_type` (full_time, partial), `wfh_policy` (remote, hybrid, on_site), `interview_type`, `feedback_source`.

Tablas: `user` y tablas de Better Auth, `company`, `job_process`, `process_status_history`, `interview`, `feedback`, `contact` + `process_contact`, `attachment`.

`job_process`: título, empresa, enlace, origen, estado, `contract_type`, `contract_time_type`, `wfh_policy`, días presenciales (si hybrid), ubicación, `daily_rate` (solo freelance), `annual_gross_salary` (solo contract), moneda (EUR por defecto), fechas de inicio y fin opcionales, fecha de aplicación, fecha límite, prioridad, interés, descripción, notas, archivado. Una restricción CHECK impide rellenar el campo de remuneración que no corresponde.

Adjuntos (CV, carta de presentación, descripción de la oferta): volumen Docker `/data/uploads`, descarga autenticada a través de la app, 10 MB por fichero, 100 MB por usuario.

## Pantallas

Login y registro, procesos activos (filtros por estado, wfh_policy, tipo de contrato, jornada), tablero (fase 2), nuevo/editar proceso, detalle (resumen, entrevistas, feedback, contactos, documentos, historial), calendario de entrevistas, empresas y contactos, ajustes.

## Fases

0. Base: repo, Next.js, Compose con PostgreSQL, esquema y migraciones, registro y login con verificación de email y captcha, email, despliegue con HTTPS.
1. MVP: procesos, lista con filtros, detalle con entrevistas, feedback, contactos, adjuntos y cambio de estado con historial.
2. Tablero, calendario, PWA, exportar CSV, comparador de salarios.
3. Recordatorios por email, estadísticas, login con Google y 2FA.
