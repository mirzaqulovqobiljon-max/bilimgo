#!/bin/sh
cd "$(dirname "$0")" || exit 1
echo 'Brauzerda http://127.0.0.1:3080/ manzilini oching.'
exec node scripts/serve-3d.mjs
