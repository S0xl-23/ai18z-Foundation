import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { forgetDestination, rememberDestination } from "@/lib/sign-in-destination";

// Everything under this folder needs a signed-in account. The session lives in the
// browser, so the check runs there only.
export const Route = createFileRoute("/_authenticated")({
  staticData: { sitemap: "exclude-subtree" },
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      // Remembered so sign-in can bring a visitor back to the agent builder.
      rememberDestination(location.pathname);
      throw redirect({ to: "/auth" });
    }
    forgetDestination();
  },
  component: () => <Outlet />,
});
