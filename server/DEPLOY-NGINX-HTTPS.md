# Serve Tazaker on HTTPS (port 443) with nginx

Use this so **https://dev007io.tazaker.co** serves your site and stays connected to MySQL via the API.

## 1. Build the frontend (same-origin API)

From project root (Tazaker-Elio):

```bash
npm run build
```

The build uses same-origin API (no port in URL), so when users open your domain, the browser will request `/events`, `/organizers`, `/artists` from the same host; nginx will proxy those to Node.

## 2. Deploy the built site to the web root

Create the directory and copy the build output:

```bash
sudo mkdir -p /var/www/tazaker
sudo cp -r /path/to/Tazaker-Elio/dist/* /var/www/tazaker/
# If your repo is e.g. in /home/ubuntu/tzkr-em-cah/Tazaker-Elio:
# sudo cp -r /home/ubuntu/tzkr-em-cah/Tazaker-Elio/dist/* /var/www/tazaker/
sudo chown -R www-data:www-data /var/www/tazaker
```

(Replace `/path/to/Tazaker-Elio` with the real path on your server.)

## 3. Get an SSL certificate (Let's Encrypt)

If you don't have a cert yet:

```bash
sudo apt update
sudo apt install -y certbot python3-certbot-nginx
sudo certbot certonly --nginx -d dev007io.tazaker.co
```

Use the paths Certbot gives you (usually under `/etc/letsencrypt/live/dev007io.tazaker.co/`). They are already set in `nginx-https.conf`.

## 4. Install the nginx config

```bash
# Replace WEBROOT in the config if you use something other than /var/www/tazaker
sudo cp /path/to/Tazaker-Elio/server/nginx-https.conf /etc/nginx/sites-available/tazaker

# Fix the root path in the config if needed (e.g. if you use /home/ubuntu/tzkr-em-cah/Tazaker-Elio/dist)
# sudo sed -i 's|root /var/www/tazaker|root /home/ubuntu/tzkr-em-cah/Tazaker-Elio/dist|' /etc/nginx/sites-available/tazaker

sudo ln -sf /etc/nginx/sites-available/tazaker /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## 5. Keep the Node API running on 3001

The API (and MySQL) must be running so nginx can proxy to it:

```bash
cd /path/to/Tazaker-Elio/server && npm run dev
```

Or run it under pm2 so it survives logout:

```bash
npm install -g pm2
cd /path/to/Tazaker-Elio/server && pm2 start src/index.js --name tazaker-api
pm2 save && pm2 startup
```

## 6. Open the site

Visit **https://dev007io.tazaker.co**. You should get the site over HTTPS and all data (events, artists, organizers) from the database via the proxied API.

## If you don't have SSL yet (testing only)

You can temporarily use HTTP on 80 with the same proxy logic. In `nginx-https.conf`, use only the second `server` block, change `listen 443 ssl http2` to `listen 80`, and remove the `ssl_certificate` / `ssl_certificate_key` lines. Then reload nginx and open **http://dev007io.tazaker.co** until the cert is ready.
