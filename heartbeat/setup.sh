#!/bin/bash
# Installs or updates the stats receiver at https://aisland.kodis.quest. Run with sudo, from the folder holding receiver.js.
set -euo pipefail
SITE=aisland.kodis.quest PORT=4700 HOME_DIR=/opt/aisland
NODE=node-v24.24.0-linux-x64 SUM=e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17
cd "$(dirname "$(readlink -f "$0")")"
[ "$(id -u)" = 0 ] || { echo "Run this with sudo."; exit 1; }
[ -f receiver.js ] && [ -f pages.js ] && [ -f tech.js ] || { echo "receiver.js, pages.js and tech.js should be beside this script."; exit 1; }
if ! systemctl is-active -q aisland && ss -ltn | grep -q ":$PORT "; then echo "Port $PORT is already in use."; exit 1; fi

echo "== Files"
id aisland >/dev/null 2>&1 || useradd --system --home-dir /var/lib/aisland --shell /usr/sbin/nologin aisland
install -d -m 755 "$HOME_DIR"
install -m 644 receiver.js pages.js tech.js "$HOME_DIR/"
echo '{ "type": "module" }' > "$HOME_DIR/package.json"
# Its own copy of Node. The system's Node, which other sites use, is left alone.
if [ ! -x "$HOME_DIR/$NODE/bin/node" ]; then
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  curl -fsSL -o "$tmp/node.tar.xz" "https://nodejs.org/dist/v24.24.0/$NODE.tar.xz"
  echo "$SUM  $tmp/node.tar.xz" | sha256sum -c -
  tar -xJf "$tmp/node.tar.xz" --no-same-owner -C "$HOME_DIR"
fi
if [ ! -f /etc/aisland.env ]; then
  (umask 077; echo "STATS_PASSWORD=$(openssl rand -hex 16)" > /etc/aisland.env)
fi

echo "== Service"
cat > /etc/systemd/system/aisland.service <<UNIT
[Unit]
Description=Flint and Thought anonymous stats receiver
After=network.target

[Service]
User=aisland
Group=aisland
StateDirectory=aisland
StateDirectoryMode=0700
WorkingDirectory=/var/lib/aisland
EnvironmentFile=/etc/aisland.env
Environment=HOST=127.0.0.1 PORT=$PORT DB_FILE=/var/lib/aisland/heartbeat.db
ExecStart=$HOME_DIR/$NODE/bin/node $HOME_DIR/receiver.js
Restart=always
RestartSec=5
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable -q aisland
systemctl restart aisland
for i in $(seq 1 20); do [ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/")" = 401 ] && break; sleep 0.5; done
[ "$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/")" = 401 ] || { echo "The receiver did not start:"; journalctl -u aisland -n 20 --no-pager; exit 1; }

echo "== Website"
if [ ! -f /etc/apache2/sites-available/aisland.conf ]; then
  # The access log leaves out visitors' network addresses.
  cat > /etc/apache2/sites-available/aisland.conf <<SITECONF
<VirtualHost *:80>
        ServerName $SITE
        ServerAdmin webmaster@localhost

        ProxyPreserveHost On
        ProxyRequests Off
        ProxyAddHeaders Off
        ProxyPass        / http://127.0.0.1:$PORT/
        ProxyPassReverse / http://127.0.0.1:$PORT/

        ErrorLog \${APACHE_LOG_DIR}/aisland-error.log
        CustomLog \${APACHE_LOG_DIR}/aisland-access.log "%t \"%r\" %>s %b"
</VirtualHost>
SITECONF
fi
a2ensite -q aisland
apache2ctl configtest || { a2dissite -q aisland; echo "Apache did not like the new site, so it is switched off again."; exit 1; }
systemctl reload apache2
[ -f /etc/apache2/sites-available/aisland-le-ssl.conf ] || certbot --apache --non-interactive --redirect -d "$SITE"

echo
echo "Done: https://$SITE"
echo "Any user name works. To see the password: sudo cat /etc/aisland.env"
