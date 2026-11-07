import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/person/", "/stages/", "/terrain/"] },
      { userAgent: ["GPTBot", "ClaudeBot", "CCBot", "Bytespider"], disallow: "/" },
    ],
  };
}