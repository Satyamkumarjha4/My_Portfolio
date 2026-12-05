// Single source of truth for contact details, social links and the words of the home page.
// The build scripts import it in Node too (the share cards, the structured data), so it reads no
// environment: the site URL is VITE_SITE_URL (vite.config.ts, src/ui/hooks/usePageMeta.ts).
import { asOf, now, statusLine } from "./now.ts"

export const site = {
  name: "Satyam Kumar Jha",
  // The job title in the structured data (index.html's Person) and on the share images.
  shortTitle: "Software Developer",
  // Where the B.Tech is from (the structured data's alumniOf).
  alumniOf: { name: "Maharaja Agrasen Institute of Technology", alternateName: "MAIT" },
  roleLine: "I build agentic AI and automation systems that hold up in production.",
  // "Now": the status line, the month the content is true as of, and the Now file (now.ts).
  statusLine,
  asOf,
  // The paragraph under the role line in the hero.
  bio: "Software developer building agentic AI and automation systems with LangGraph. Pursuing a B.Tech in Computer Science at MAIT, Delhi, since 2023.",
  location: "Delhi NCR, India",
  // The paragraph under the "My journey" heading.
  journeyIntro: "Tap any stop to see its details. Highlights shows the main stops; Everything shows the whole journey.",
  // The card at the end of the page ("Contact me").
  terminus: {
    label: "End of the line, for now",
    headline: "Next stop: your team? Let’s talk.",
    line: "I’m looking for teams where I can contribute to real systems and learn from people who’ve built more than I have.",
    workOnTitle: "What I work on",
    workOn: ["Agentic AI and LangGraph systems", "Automation, backends and APIs", "Open to collaborating and learning"],
    emailLabel: "Email me",
    resumeLabel: "Download résumé",
    // The photo behind the panel (public/photos/), and its smaller copy for narrow screens. Until
    // the real photo is dropped in it is a neutral placeholder: change `alt` with the photo.
    photo: { src: "/photos/terminus.webp", small: "/photos/terminus-1200.webp", alt: "Placeholder photo: a warm gradient with fine diagonal lines" },
  },
  // The line above the terminus card; the date is the month of the build.
  footer: { credit: "Built by Satyam", stack: "React, Vite, content in JSON" },
  now,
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
