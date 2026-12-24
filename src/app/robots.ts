import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/admin", "/arena", "/friends", "/profile", "/settings", "/practice/", "/chat", "/history", "/performance", "/login", "/signup", "/forgot-password", "/reset-password", "/verify-email", "/design-system"] }],
    ...(siteUrl ? { sitemap: `${siteUrl.replace(/\/$/, "")}/sitemap.xml` } : {}),
  };
}
