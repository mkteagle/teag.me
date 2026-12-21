const publicAndWorkspacePaths = new Set([
  "/", "/test", "/test/closed", "/scanner", "/scanner/privacy", "/scanner/terms", "/scanner/delete-account",
  "/privacy", "/terms", "/auth/login", "/dashboard", "/generate", "/history",
  "/settings", "/upgrade", "/docs", "/guides/menu-qr-code", "/link-pages", "/admin/dashboard", "/not-found",
]);

export function analyticsPath(pathname: string) {
  if (publicAndWorkspacePaths.has(pathname)) return pathname;
  if (pathname.startsWith("/link-pages/")) return "/link-pages/[id]";
  if (pathname.startsWith("/analytics/")) return "/analytics/[id]";
  return "/other";
}

