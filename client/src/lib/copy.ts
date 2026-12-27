/**
 * Puts text on the clipboard and resolves `true` only once it is really there. Say "Copied" after this
 * resolves, never before: a fake confirmation leaves people pasting nothing into WhatsApp.
 *
 * Where the Clipboard API is missing or refused (an http preview, some in-app browsers, an old Safari),
 * it tries the hidden-textarea copy. If both fail it resolves `false`: tell the person to select the text.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* Try the older way below. */
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.cssText =
      "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
    document.body.appendChild(el);
    el.select();
    // execCommand is deprecated but is still the only fallback browsers offer.
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  } catch {
    return false;
  }
}

/** What to say when copying failed. */
export const COPY_FAILED = "Couldn't copy. Select the text and copy it.";
