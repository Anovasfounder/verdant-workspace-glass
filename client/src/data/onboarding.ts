// What sign-up and the agency setup ask, in one place so both stay the same.

/** Services a studio can say it offers. Fills the public page's services (Marketing → Your page). */
export const SERVICES = ["Web design", "Development", "E-commerce", "Branding", "UI/UX", "Mobile apps", "SEO", "Marketing", "Content"] as const;

/** Team sizes for agencies. Picks the agency plan suggested in the agency setup. */
export const TEAM_SIZES = ["2–5", "6–15", "16–50", "50+"] as const;
