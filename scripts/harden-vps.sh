#!/usr/bin/env bash
set -euo pipefail

# Idempotent baseline hardening script for an Ubuntu 22.04/24.04 VPS running md-to-web.
# Run as a sudo-capable user AFTER verifying SSH key login works!
#   sudo bash scripts/harden-vps.sh

if [ "$(id -u)" -ne 0 ]; then
  echo "Please run as root (sudo bash scripts/harden-vps.sh)" >&2
  exit 1
fi

TARGET_USER="${SUDO_USER:-azureuser}"
TARGET_HOME="$(getent passwd "$TARGET_USER" | cut -d: -f6 || true)"
if [ -z "$TARGET_HOME" ] || [ ! -s "${TARGET_HOME}/.ssh/authorized_keys" ]; then
  echo "Refusing to disable SSH passwords: ${TARGET_HOME:-<unknown>}/.ssh/authorized_keys is missing or empty." >&2
  exit 1
fi

echo "==> 1/5 Installing fail2ban, python3-systemd, ufw, and unattended-upgrades"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq fail2ban python3-systemd ufw unattended-upgrades

echo "==> 2/5 Hardening SSH daemon (01-hardening.conf wins over 50-cloud-init.conf)"
cat > /etc/ssh/sshd_config.d/01-hardening.conf <<'EOF'
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
X11Forwarding no
MaxAuthTries 3
EOF
sshd -t
systemctl reload ssh || systemctl reload sshd

echo "==> 3/5 Configuring UFW firewall (22, 80, 443)"
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment "SSH"
ufw allow 80/tcp comment "HTTP"
ufw allow 443/tcp comment "HTTPS"
ufw --force enable

echo "==> 4/5 Configuring fail2ban for SSH (systemd journal backend)"
cat > /etc/fail2ban/jail.local <<'EOF'
[sshd]
enabled = true
port = ssh
backend = systemd
maxretry = 5
findtime = 10m
bantime = 1h
EOF
systemctl enable --now fail2ban
systemctl restart fail2ban

echo "==> 5/5 Enabling automatic security updates & Docker log rotation"
dpkg-reconfigure -f noninteractive unattended-upgrades

mkdir -p /etc/docker
if [ ! -f /etc/docker/daemon.json ]; then
  cat > /etc/docker/daemon.json <<'EOF'
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
EOF
  if systemctl is-active --quiet docker; then
    systemctl restart docker
  fi
fi

echo "Done! Current firewall status:"
ufw status numbered
