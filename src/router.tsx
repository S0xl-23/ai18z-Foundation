import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    // Page changes animate (see the warp keyframes in styles.css); search-only changes such as
    // typing in the conversation filter must not, or every keystroke would replay it.
    defaultViewTransition: { types: ({ pathChanged }) => (pathChanged ? ["warp"] : false) },
  });

  return router;
};
