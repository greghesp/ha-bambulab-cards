import { expect, test, type Page } from "@playwright/test";

type Feed = "webrtc" | "mjpeg" | "image";
interface Size { width: number; height: number }
interface Box { left: number; top: number; right: number; bottom: number }

const PICTURES: Record<string, Size> = {
  "16:9": { width: 1280, height: 720 },
  "64:45": { width: 1536, height: 1080 },
  portrait: { width: 720, height: 1280 },
};

async function openVideo(page: Page, feed: Feed, picture: Size, cardWidth: number) {
  await page.goto(`/?card=print-status&theme=light&style=simple&width=${cardWidth}&printer=printer_h3c&camera=${picture.width}x${picture.height}&feed=${feed}`);
  await expect(page.locator("html")).toHaveAttribute("data-ready", "true");
  await page.locator("a1-screen-card .video-toggle-button").click();
  // Home Assistant updates the card every few seconds, which lets it pick up the picture's size
  await page.evaluate(() => { setInterval((window as any).updateHass, 100); });
}

/** Where the picture itself is, which can be less than its element, and where the buttons on it are. */
async function measure(page: Page): Promise<{ picture: Box; preview: Box; buttons: Box[] }> {
  return page.locator("a1-screen-card").evaluate((screen: any) => {
    const root = screen.shadowRoot;
    const toBox = (element: Element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const stream = root.querySelector("ha-camera-stream")?.shadowRoot;
    const media = stream?.querySelector("ha-web-rtc-player")?.shadowRoot.querySelector("video")
      ?? stream?.querySelector("img") ?? root.querySelector(".image_camera");
    const naturalWidth = media.videoWidth ?? media.naturalWidth;
    const naturalHeight = media.videoHeight ?? media.naturalHeight;
    const rect = media.getBoundingClientRect();
    const scale = Math.min(rect.width / naturalWidth, rect.height / naturalHeight);
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    return {
      picture: {
        left: x - (naturalWidth * scale) / 2,
        right: x + (naturalWidth * scale) / 2,
        top: y - (naturalHeight * scale) / 2,
        bottom: y + (naturalHeight * scale) / 2,
      },
      preview: toBox(root.querySelector(".ha-bambulab-ssc-preview")),
      buttons: [...root.querySelectorAll(".video-wrapper button")].map(toBox),
    };
  });
}

async function expectButtonsOnPicture(page: Page, state: string) {
  await expect(async () => {
    const { picture, preview, buttons } = await measure(page);
    const details = `${state}: ${JSON.stringify({ picture, preview, buttons })}`;
    const inside = (inner: Box, outer: Box) =>
      inner.left >= outer.left - 1 && inner.top >= outer.top - 1 &&
      inner.right <= outer.right + 1 && inner.bottom <= outer.bottom + 1;
    expect(buttons.length, details).toBeGreaterThan(0);
    expect(inside(picture, preview), `The picture is cut off. ${details}`).toBe(true);
    // As large as fits: it touches the preview on two opposite sides
    const spareWidth = preview.right - preview.left - (picture.right - picture.left);
    const spareHeight = preview.bottom - preview.top - (picture.bottom - picture.top);
    expect(Math.min(spareWidth, spareHeight), `The picture is too small. ${details}`).toBeLessThan(2);
    for (const button of buttons) {
      expect(inside(button, picture), `A button is off the picture. ${details}`).toBe(true);
    }
  }).toPass({ timeout: 3000 });
}

for (const feed of ["webrtc", "mjpeg", "image"] as const) {
  for (const [name, picture] of Object.entries(PICTURES)) {
    for (const cardWidth of [400, 700]) {
      test(`Video buttons sit on the picture, ${feed}, ${name}, ${cardWidth}px card`, async ({ page }) => {
        await openVideo(page, feed, picture, cardWidth);
        await expectButtonsOnPicture(page, "normal");
        await page.locator("a1-screen-card .video-maximize-btn").click();
        await expectButtonsOnPicture(page, "expanded");
        await page.locator("a1-screen-card .video-maximizefull-btn").click();
        await expectButtonsOnPicture(page, "fullscreen");
      });
    }
  }
}
