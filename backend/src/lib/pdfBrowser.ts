// Pengelola singleton instance Chromium Puppeteer agar tidak meluncurkan browser baru tiap permintaan PDF.

import puppeteer, { type Browser } from 'puppeteer';

let browserInstance: Browser | null = null;
let launchingPromise: Promise<Browser> | null = null;

/** Mengembalikan instance Browser Puppeteer aktif (dibuat secara lazy saat dibutuhkan). */
export async function getPdfBrowser(): Promise<Browser> {
  if (browserInstance && browserInstance.connected) {
    return browserInstance;
  }

  if (!launchingPromise) {
    launchingPromise = puppeteer
      .launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
      })
      .then((browser) => {
        browserInstance = browser;
        browser.once('disconnected', () => {
          browserInstance = null;
          launchingPromise = null;
        });
        return browser;
      })
      .catch((err) => {
        launchingPromise = null;
        throw err;
      });
  }

  return launchingPromise;
}

/** Menutup instance Browser Puppeteer dengan bersih agar tidak meninggalkan proses Chromium zombie. */
export async function closePdfBrowser(): Promise<void> {
  const current = browserInstance;
  browserInstance = null;
  launchingPromise = null;
  if (current) {
    await current.close();
  }
}
