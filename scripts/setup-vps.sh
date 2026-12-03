#!/usr/bin/env bash
# Prepara uma VPS Ubuntu nova para receber o deploy. Rodar uma vez, como root:
#   bash setup-vps.sh
set -euo pipefail

DEPLOY_USER="deploy"
APP_DIR="/opt/app"

if [ "$(id -u)" -ne 0 ]; then
  echo "rode como root" >&2
  exit 1
fi

apt-get update
apt-get install -y ca-certificates curl ufw

if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sh
fi

# usuário sem senha, que entra só por chave e pode usar o Docker
if ! id "$DEPLOY_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
fi
usermod -aG docker "$DEPLOY_USER"

install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
if [ -f /root/.ssh/authorized_keys ] && [ ! -f "/home/$DEPLOY_USER/.ssh/authorized_keys" ]; then
  install -m 600 -o "$DEPLOY_USER" -g "$DEPLOY_USER" \
    /root/.ssh/authorized_keys "/home/$DEPLOY_USER/.ssh/authorized_keys"
fi

install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$APP_DIR"

# só SSH e web ficam abertos; o banco não é exposto para fora
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo "pronto: crie o arquivo $APP_DIR/.env e rode o workflow de deploy"
