// What sign-up and the agency setup ask, in one place so both stay the same.

/** Suggested services. Every studio keeps its own list (Settings → Business) and can add any others. */
export const SERVICES = ["Web design", "Development", "E-commerce", "Branding", "UI/UX", "Mobile apps", "SEO", "Marketing", "Content"] as const;

/** Team sizes for agencies. Picks the agency plan suggested in the agency setup. */
export const TEAM_SIZES = ["2–5", "6–15", "16–50", "50+"] as const;
