# TikTok - Intégration (Playwright)

## Pré-requis
- Navigateur Playwright installé.
```bash
cd api
npm install
npm run pw:install
```

## Créer un storage state (login)
1. Crée `api/tiktok-login.ts` (script manuel) qui ouvre `https://www.tiktok.com/login`, connecte-toi, puis sauvegarde `tiktok-storage.json`.
2. Lance le script une fois.

Exemple minimal (à adapter):
```ts
import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto('https://www.tiktok.com/login');
  // Connecte-toi manuellement, puis:
  await context.storageState({ path: 'tiktok-storage.json' });
  await browser.close();
})();
```

## Upload depuis l'API
```bash
curl -X POST http://localhost:3000/tiktok/upload -H "Content-Type: application/json" -d '{
  "path": "./shared/renders/final.mp4",
  "title": "Mon short",
  "storageStatePath": "./tiktok-storage.json"
}'
```

Note: Le bouton Publier n'est pas cliqué automatiquement par sécurité. Tu peux l'activer si tu veux, mais teste bien.