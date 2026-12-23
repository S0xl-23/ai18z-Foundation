import { describe, expect, it } from "vitest";

import { DEPLOY_FIRST_MESSAGES, DEPLOY_FOLLOW_UP_MESSAGES } from "@/lib/deploy-example";
import { cleanSharedMessages } from "@/lib/shared-agent-shared";

describe("deploy guide examples", () => {
  it("shows requests the public agent endpoint accepts", () => {
    expect(cleanSharedMessages(DEPLOY_FIRST_MESSAGES)).toEqual(DEPLOY_FIRST_MESSAGES);
    expect(cleanSharedMessages(DEPLOY_FOLLOW_UP_MESSAGES)).toEqual(DEPLOY_FOLLOW_UP_MESSAGES);
  });
});
