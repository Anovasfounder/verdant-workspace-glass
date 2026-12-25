/**
 * Site switch. While COMING_SOON is true the live site shows only the "Coming soon" screen; none of the app is rendered or loaded.
 * Local development (`bun run dev`) still shows the full app so work can continue.
 * To go live again: set COMING_SOON to false and push.
 */
export const COMING_SOON = false;

export const siteLocked = COMING_SOON && process.env.NODE_ENV !== "development";


/** The public address, for canonical links, the sitemap and structured data. */
export const SITE_URL = (process.env["NEXT_PUBLIC_SITE_URL"] ?? "https://www.quicklee.pro").replace(/\/$/, "");

/** The picture shown when a marketing page is shared (WhatsApp, X, LinkedIn…). Apps cache it by address: give a new picture a new file name. */
export const SOCIAL_IMAGE = {
  url: "/brand/quicklee-social.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: "Lee, the pixel squirrel, standing on giant Quicklee letters in a flower meadow. Made for people who work for themselves.",
};
