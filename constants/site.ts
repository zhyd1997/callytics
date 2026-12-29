const githubUrl = "https://github.com/zhyd1997/callytics"

export const SITE_CONFIG = {
  name: "Callytics",
  description: "Analytics for Cal.com users",
  githubUrl,
  links: {
    overview: "/demo",
    privacy: "/privacy",
    terms: "/terms",
    contact: `${githubUrl}/issues`,
  },
} as const
