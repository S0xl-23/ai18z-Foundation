import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { listingFace } from "./community.server";

/** A published agent's name and description for its page title; null when it isn't public. */
export const getListingFace = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ id: z.string().max(64) }).parse(data))
  .handler(async ({ data }) => listingFace(data.id));
