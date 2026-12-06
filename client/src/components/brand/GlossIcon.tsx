/**
 * GlossLine glass icons (.claude/skills/glossline-icons/SKILL.md): a dark glossy solid behind,
 * a frosted glass pane in front, round ink on top. Specs live in scripts/glossline/specs and are
 * rendered by scripts/glossline/glyph.py into public/glossline as a light and a dark SVG.
 *
 * Both themes are rendered; CSS (`.gl-light` / `.gl-dark` in styles.css) shows the one that suits
 * the surface under the icon: light UI → light, dark UI or an ink fill → dark.
 * Use for icons shown at about 24px and up (section icons). Small inline UI icons stay lucide.
 */
export const glossIcons = ["home", "folder", "analytics", "chat", "megaphone", "briefcase", "documents", "wallet", "wand", "users", "settings", "connections", "calendar", "calculator", "todo", "pulse"] as const;
export type GlossName = (typeof glossIcons)[number];

export function GlossIcon({ name, className = "" }: { name: GlossName; className?: string }) {
  return (
    <span aria-hidden className={`gloss-icon ${className}`}>
      <img src={`/glossline/${name}-glass-light.svg`} alt="" draggable={false} className="gl-light" />
      <img src={`/glossline/${name}-glass-dark.svg`} alt="" draggable={false} className="gl-dark" />
    </span>
  );
}
