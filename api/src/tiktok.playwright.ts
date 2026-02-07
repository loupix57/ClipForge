import { chromium, BrowserContext } from 'playwright';

export async function uploadToTikTok(params: { videoPath: string; title?: string; tags?: string[]; storageStatePath?: string }) {
  const storageState = params.storageStatePath || './tiktok-storage.json';
  const browser = await chromium.launch({ headless: false });
  let context: BrowserContext | null = null;
  try {
    context = await browser.newContext({ storageState });
    const page = await context.newPage();
    await page.goto('https://www.tiktok.com/upload');

    // Attendre l'input file
    const fileInput = page.locator('input[type="file"]');
    await fileInput.waitFor({ state: 'visible', timeout: 30000 });
    await fileInput.setInputFiles(params.videoPath);

    // Remplir le titre/caption si possible
    if (params.title) {
      const caption = page.locator('div[contenteditable="true"]');
      await caption.first().click();
      await caption.first().fill(params.title);
    }

    // Publier: le sélecteur exact peut changer, on tente un bouton contenant "Publier" ou "Post"
    const publishButton = page.locator('button:has-text("Publier"), button:has-text("Post")');
    await publishButton.first().waitFor({ state: 'attached', timeout: 60000 });

    // Ne pas cliquer automatiquement pour éviter les accidents; retourner prêt à publier
    return { ok: true, ready: true };
  } finally {
    await context?.close();
    await browser.close();
  }
}