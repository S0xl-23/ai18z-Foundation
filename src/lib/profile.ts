import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a display name")
  .max(80, "Keep the name under 80 characters");

export type Profile = {
  userId: string;
  email: string;
  displayName: string;
  /** Either a picture link from the sign-in provider or a file path in avatar storage. */
  avatarRef: string | null;
  /** A link the browser can show right now. */
  avatarUrl: string | null;
};

const isLink = (value: string) => value.startsWith("http://") || value.startsWith("https://");

async function resolveAvatar(ref: string | null): Promise<string | null> {
  if (!ref) return null;
  if (isLink(ref)) return ref;
  const { data, error } = await supabase.storage.from("avatars").createSignedUrl(ref, 60 * 60);
  if (error) return null;
  return data.signedUrl;
}

export const profileQuery = queryOptions({
  queryKey: ["profile"],
  staleTime: 30 * 60 * 1000,
  queryFn: async (): Promise<Profile> => {
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) throw new Error("You are signed out.");
    const user = auth.user;
    const fallbackName = (user.email ?? "").split("@")[0] ?? "";

    const existing = await supabase
      .from("profiles")
      .select("display_name, avatar_url")
      .eq("id", user.id)
      .maybeSingle();
    if (existing.error) throw new Error(existing.error.message);
    let row = existing.data;
    if (!row) {
      const created = await supabase
        .from("profiles")
        .insert({ id: user.id, display_name: fallbackName })
        .select("display_name, avatar_url")
        .single();
      if (created.error) throw new Error(created.error.message);
      row = created.data;
    }

    return {
      userId: user.id,
      email: user.email ?? "",
      displayName: row.display_name || fallbackName,
      avatarRef: row.avatar_url,
      avatarUrl: await resolveAvatar(row.avatar_url),
    };
  },
});

export async function saveProfile(input: {
  profile: Profile;
  displayName: string;
  avatarFile: File | null;
}): Promise<void> {
  const { profile, avatarFile } = input;
  const displayName = displayNameSchema.parse(input.displayName);
  let avatarRef = profile.avatarRef;

  if (avatarFile) {
    if (!AVATAR_TYPES.includes(avatarFile.type))
      throw new Error("Choose a PNG, JPG, WebP or GIF picture.");
    if (avatarFile.size > AVATAR_MAX_BYTES) throw new Error("Choose a picture smaller than 2 MB.");
    const extension = avatarFile.type.split("/")[1] ?? "png";
    const path = `${profile.userId}/avatar-${Date.now()}.${extension}`;
    const upload = await supabase.storage
      .from("avatars")
      .upload(path, avatarFile, { contentType: avatarFile.type });
    if (upload.error) throw new Error(upload.error.message);
    avatarRef = path;
  }

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: displayName,
      avatar_url: avatarRef,
      updated_at: new Date().toISOString(),
    })
    .eq("id", profile.userId);
  if (error) throw new Error(error.message);

  // The old picture is only removed once the new one is saved on the profile.
  if (avatarFile && profile.avatarRef && !isLink(profile.avatarRef)) {
    await supabase.storage.from("avatars").remove([profile.avatarRef]);
  }
}
