#!/bin/sh
set -eu

template=${1:-/etc/nginx/site}
root=${2:-/usr/share/nginx/html}

SITE_URL=${FRONTEND_URL:-}
export SITE_URL="${SITE_URL%/}"
export CONTACT_EMAIL="${CONTACT_EMAIL:-}"

awk '
  /<\/head>/ {
    if (ENVIRON["SITE_URL"] != "") {
      print "    <link rel=\"canonical\" href=\"" ENVIRON["SITE_URL"] "/\" />"
      print "    <meta property=\"og:url\" content=\"" ENVIRON["SITE_URL"] "/\" />"
    }
    if (ENVIRON["CONTACT_EMAIL"] != "")
      print "    <meta name=\"contact-email\" content=\"" ENVIRON["CONTACT_EMAIL"] "\" />"
  }
  { print }
  /"name": "PixelPocket",/ && ENVIRON["SITE_URL"] != "" {
    print "        \"url\": \"" ENVIRON["SITE_URL"] "/\","
  }
' "$template/index.html" > "$root/index.html"

cp "$template/robots.txt" "$root/robots.txt"
rm -f "$root/sitemap.xml"

if [ -n "$SITE_URL" ]; then
  printf '\nSitemap: %s/sitemap.xml\n' "$SITE_URL" >> "$root/robots.txt"
  {
    printf '<?xml version="1.0" encoding="UTF-8"?>\n'
    printf '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    for path in / /library /privacy /terms; do
      printf '  <url><loc>%s%s</loc></url>\n' "$SITE_URL" "$path"
    done
    printf '</urlset>\n'
  } > "$root/sitemap.xml"
fi
