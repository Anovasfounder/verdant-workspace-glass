import type { Todo } from "@/data/workspace";
import { useMemo } from "react";
import { persisted } from "./store";
import { useSession } from "./session";
import { isLeeLang, type LeeLang } from "@/data/lee-languages";
import { defaultProfile, normalizeProfile, type Profile } from "@/data/avatars";

/**
 * The signed-in workspace user's profile: display name, headline and their living avatar.
 * Private per account, synced with the user’s profile record. Never used in the client
 * portal: clients keep the letter badge.
 */
export const profileStore = persisted<(Partial<Profile> & { todos?: Todo[]; leeLang?: LeeLang }) | null>("verdant-profile:v1", null);

/** The language Lee replies in (profile menu → Lee speaks). Saved with the private profile. */
export function useLeeLang(): LeeLang {
  const v = profileStore.use()?.leeLang;
  return isLeeLang(v) ? v : "auto";
}
export function setLeeLang(lang: LeeLang) {
  profileStore.set((p) => ({ ...p, leeLang: lang }));
}

export function useProfile(): Profile {
  const name = useSession()?.name ?? "";
  const saved = profileStore.use();
  return useMemo(() => (saved ? normalizeProfile(saved, name) : defaultProfile(name)), [saved, name]);
}

/** Change the profile; `name` is the account name used to seed a first profile. */
export function updateProfile(name: string, patch: Partial<Profile> | ((p: Profile) => Partial<Profile>)) {
  profileStore.set((cur) => {
    const p = cur ? normalizeProfile(cur, name) : defaultProfile(name);
    return { ...cur, ...p, ...(typeof patch === "function" ? patch(p) : patch) };
  });
}

/** The name to show for the signed-in user: their display name, else the account name. */
export function useMyName(): string {
  const s = useSession();
  const p = useProfile();
  return p.displayName.trim() || s?.name || "";
}
