import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { communityErrorMessage, saveCreatorProfile, type CreatorProfile } from "@/lib/community";
import { MAX_BIO } from "@/lib/community-shared";

/** The public username and bio shown next to everything a creator publishes. */
export function CreatorProfileForm({ profile }: { profile: CreatorProfile | null }) {
  const queryClient = useQueryClient();
  const [username, setUsername] = useState(profile?.username ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");

  const save = useMutation({
    mutationFn: () => saveCreatorProfile({ username, bio }, profile !== null),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["community"] });
      toast.success(profile ? "Creator profile updated" : "Creator profile created");
    },
    onError: (error) => toast.error(communityErrorMessage(error, "The profile couldn't be saved. Try again.")),
  });

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="grid gap-5">
      <div className="grid gap-1.5">
        <Label htmlFor="creator-username">Username</Label>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
          <span aria-hidden="true" className="text-muted-foreground">
            @
          </span>
          <Input
            id="creator-username"
            value={username}
            maxLength={24}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="yourname"
            onChange={(event) => setUsername(event.target.value.toLowerCase())}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          3 to 24 letters, numbers or underscores. Shown on every agent you publish, instead of
          your email or account name.
        </p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="creator-bio">Short bio</Label>
        <Textarea
          id="creator-bio"
          rows={3}
          value={bio}
          maxLength={MAX_BIO}
          placeholder="What you build, in a sentence or two."
          onChange={(event) => setBio(event.target.value)}
        />
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : profile ? "Save profile" : "Create creator profile"}
        </Button>
      </div>
    </form>
  );
}
