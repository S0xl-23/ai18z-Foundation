import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { sharedAgentFace } from "./shared-agent.server";

/** What a shared agent's public page shows; the name is null when the link is off or wrong. */
export const getSharedAgentName = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ shareId: z.string().max(64) }).parse(data))
  .handler(async ({ data }) => {
    const face = await sharedAgentFace(data.shareId);
    return { name: face?.name ?? null, greeting: face?.greeting ?? "", starters: face?.starters ?? [] };
  });
