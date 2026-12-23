import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isSignature, isWalletAddress, type ClaimResult } from "./credits-shared";
import { burnSetup, claimBurn, walletBalance, type BurnSetup, type WalletBalance } from "./credits.server";

/** A wallet's public balance. Anyone can ask: the same figures are public on Solana. */
export const getWalletBalance = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ wallet: z.string().refine(isWalletAddress) }).parse(data))
  .handler(async ({ data }): Promise<WalletBalance | null> => {
    try {
      return await walletBalance(data.wallet);
    } catch (error) {
      console.error("[credits] wallet balance failed", error);
      return null;
    }
  });

export const getBurnSetup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ wallet: z.string().refine(isWalletAddress) }).parse(data))
  .handler(async ({ data, context }): Promise<BurnSetup | null> => {
    try {
      return await burnSetup(context.userId, data.wallet);
    } catch (error) {
      console.error("[credits] burn setup failed", error);
      return null;
    }
  });

export const claimTokenBurn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ signature: z.string().refine(isSignature) }).parse(data))
  .handler(async ({ data, context }): Promise<ClaimResult> => {
    try {
      return await claimBurn(context.userId, data.signature);
    } catch (error) {
      // The network being busy never loses a burn: the same transaction can be checked again.
      console.error("[credits] burn check failed", error);
      return { status: "pending" };
    }
  });
