#!/bin/bash
# Daily worker: render a fresh /reveal clip and deploy it so /reveal-clip.mp4 is current.
# Run by launchd (com.cratecheck.dailyclip) ~1pm local. Logs to /tmp/cratecheck-dailyclip.log.
# Free: uses this Mac + Vercel Hobby. If the Mac is asleep, launchd runs it on next wake.
export PATH="$HOME/.nvm/versions/node/v24.16.0/bin:/usr/local/bin:/usr/bin:/bin"
cd $HOME/cratecheck || exit 1
echo "=== $(date) daily-drop start ==="
node scripts/render-reveal.mjs && npx --yes vercel --prod --yes >/tmp/cratecheck-deploy.log 2>&1
echo "deploy exit: $?"
echo "=== $(date) daily-drop done ==="
