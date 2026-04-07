import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard/", "/admin/", "/warehouse/", "/api/"],
    },
    sitemap: "https://type-d-project.vercel.app/sitemap.xml",
  };
}
