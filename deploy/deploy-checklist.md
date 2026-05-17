# VPS Manager Deploy Checklist

## 1. Prepare the VPS

```bash
sudo apt update
sudo apt install -y git curl build-essential
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo useradd --system --create-home --home-dir /opt/vps-manager --shell /usr/sbin/nologin vps-manager
```

Copy or clone the project into `/opt/vps-manager`, then set ownership:

```bash
sudo chown -R vps-manager:vps-manager /opt/vps-manager
```

## 2. Configure production secrets

```bash
cd /opt/vps-manager
sudo -u vps-manager cp .env.production.example .env
openssl rand -hex 32
npm run auth:hash -- "replace-with-a-strong-password"
```

Edit `/opt/vps-manager/.env`:

```bash
sudo nano /opt/vps-manager/.env
```

Set:

- `ADMIN_EMAIL`
- `ADMIN_PASSWORD_HASH`
- `SESSION_SECRET`
- `COLLECTOR_TOKEN`
- `DATABASE_URL="file:/opt/vps-manager/prisma/prod.db"`
- `APP_URL="http://127.0.0.1:3100"`

## 3. Install and build

```bash
cd /opt/vps-manager
sudo -u vps-manager npm ci
sudo -u vps-manager npm run db:push
sudo -u vps-manager npm run build
sudo -u vps-manager npm run collector:build
```

## 4. Install systemd services

```bash
sudo cp deploy/vps-manager-web.service /etc/systemd/system/
sudo cp deploy/vps-manager-collector.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now vps-manager-web
sudo systemctl enable --now vps-manager-collector
sudo systemctl status vps-manager-web
sudo systemctl status vps-manager-collector
```

## 5. Configure reverse proxy

### Nginx option

Replace `monitor.example.com` in `deploy/nginx-vps-manager.conf`, then:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
sudo cp deploy/nginx-vps-manager.conf /etc/nginx/sites-available/vps-manager
sudo ln -s /etc/nginx/sites-available/vps-manager /etc/nginx/sites-enabled/vps-manager
sudo nginx -t
sudo certbot --nginx -d monitor.example.com
sudo systemctl reload nginx
```

### Caddy option

Replace `monitor.example.com` in `deploy/Caddyfile`, then:

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install -y caddy
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

## 6. Firewall

Expose only SSH and web traffic:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

Do not expose port `3100` publicly. It should stay reachable only from `127.0.0.1`.

## 7. Smoke tests

```bash
curl -I http://127.0.0.1:3100/login
curl -I https://monitor.example.com/login
journalctl -u vps-manager-web -f
journalctl -u vps-manager-collector -f
```

Log in, wait 30 seconds, and confirm the dashboard shows fresh collector data.
