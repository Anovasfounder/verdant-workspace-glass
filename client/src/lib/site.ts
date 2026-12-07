/**
 * Site switch. While COMING_SOON is true the live site (Vercel and the published Lovable
 * site) shows only the "Coming soon" screen; none of the app is rendered or loaded.
 * Local development (`bun run dev`) still shows the full app so work can continue.
 * To go live again: set COMING_SOON to false and push.
 */
export const COMING_SOON = false;

export const siteLocked = COMING_SOON && process.env.NODE_ENV !== "development";

