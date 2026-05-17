# VPS Manager

Dashboard Next.js per monitorare una VPS Linux IONOS con collector locale, login admin, storico SQLite e soglie visive.

## Setup locale

1. Installa le dipendenze:

```bash
npm install
```

2. Crea `.env` partendo da `.env.example`.

3. Genera l'hash della password admin:

```bash
npm run auth:hash -- "password-sicura"
```

4. Inizializza SQLite e Prisma:

```bash
npm run db:push
```

5. Carica dati demo opzionali:

```bash
npm run seed:mock
```

6. Avvia la dashboard:

```bash
npm run dev
```

## Deploy su VPS

La configurazione pronta per produzione è in `deploy/`:

- `vps-manager-web.service`: servizio systemd per Next.js in produzione.
- `vps-manager-collector.service`: servizio systemd per il collector locale.
- `nginx-vps-manager.conf`: reverse proxy HTTPS con Nginx e Let's Encrypt.
- `Caddyfile`: alternativa Caddy con HTTPS automatico.
- `deploy-checklist.md`: procedura completa da seguire sulla VPS.

Prima del deploy copia `.env.production.example` in `.env` e cambia tutti i segreti.

```bash
openssl rand -hex 32
npm run auth:hash -- "password-sicura"
npm ci
npm run db:push
npm run build
npm run collector:build
```

Guida completa: `deploy/deploy-checklist.md`.

## Collector sulla VPS

Il collector legge `/proc`, `df` e `ps`, poi invia gli snapshot a:

```text
POST /api/metrics/ingest
Authorization: Bearer <COLLECTOR_TOKEN>
```

In sviluppo:

```bash
npm run collector
```

In produzione:

```bash
npm run build
npm run collector:build
npm run start
```

Installa `deploy/vps-manager-collector.service` in `/etc/systemd/system/`, adatta `WorkingDirectory`, `EnvironmentFile`, utente e percorso `npm`, poi abilita il servizio:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now vps-manager-collector
```

## Script utili

```bash
npm run test
npm run build
npm run db:studio
```
