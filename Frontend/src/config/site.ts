// Single source of truth for contact details, social links and the site URL.
// The site URL comes from VITE_SITE_URL (see vite.config.ts); index.html, the
// sitemap and robots.txt are built from the same value.
export const site = {
  name: "Satyam Kumar Jha",
  url: import.meta.env.VITE_SITE_URL,
  roleLine: "I build agentic AI and automation systems that hold up in production.",
  statusLine: "Now · B.Tech final year",
  // The paragraph under the role line in the hero.
  bio: "Software developer building agentic AI and automation systems with LangGraph. Pursuing a B.Tech in Computer Science at MAIT, Delhi, since 2023.",
  location: "Delhi NCR, India",
  // The paragraph under "The line" heading.
  lineIntro: "Anything with a duration branches off and merges back when it ends. One-day events are stops on the main line. Tap any row to open its file.",
  // Where the line ends (also the footer text).
  terminus: {
    title: "End of the line, for now.",
    line: "I’m looking for teams where I can contribute to real systems and learn from people who’ve built more than I have.",
  },
  // The "Now" stop of the line; its title is `statusLine`.
  now: {
    tagline: "B.Tech final year.",
    overview: "In the final year of the B.Tech at MAIT, Delhi.",
    facts: [{ k: "studying", v: "B.Tech CSE, final year" }],
  },
  // Paths in public/. The files may not exist yet.
  photos: ["/photos/satyam-1.jpg", "/photos/satyam-2.jpg", "/photos/satyam-3.jpg"],
  email: "satyamjha4@gmail.com",
  github: {
    handle: "Satyamkumarjha4",
    url: "https://github.com/Satyamkumarjha4",
    repoUrl: "https://github.com/Satyamkumarjha4/My_Portfolio",
  },
  linkedin: {
    handle: "satyamkumarjha4",
    url: "https://www.linkedin.com/in/satyamkumarjha4",
  },
  resumeUrl: "https://drive.google.com/file/d/1tQ9_ap-tw5Et5qku7h7328wDLC3Bg8I8/view?usp=sharing",
} as const
