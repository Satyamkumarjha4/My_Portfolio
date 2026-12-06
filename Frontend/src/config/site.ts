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
    // The same button under 400px wide, so it stays beside "Email me" (its name stays the full label).
    resumeShortLabel: "Résumé",
    // The photo behind the panel (public/photos/, made by scripts/photos.mjs), its size, and its
    // half-size copy for narrow screens. `position` keeps the subject (top left) in view above the
    // panel; `edge` is the colour of the photo's bottom edge, for the card below it on phones.
    photo: {
      src: "/photos/terminus.webp",
      small: "/photos/terminus-960.webp",
      width: 1920,
      height: 1081,
      position: "left top",
      edge: "#1a2a40",
      alt: "Satyam in a white shirt, hands in his pockets, looking to the side, on a dark blue background",
    },
  },
  // The line above the terminus card; the date is the month of the build.
  footer: { credit: "Built by Satyam", stack: "React, Vite, content in JSON" },
  now,
  // The hero's photo stack, top first: paths in public/ (made by scripts/photos.mjs, 1200 and 600
  // wide, 15:16) and what each shows. Any number: one is a plain photo, more make a stack, and a
  // photo whose file is missing is left out. Add or remove one here and in scripts/photos.mjs.
  photos: [
    { src: "/photos/satyam-1.webp", small: "/photos/satyam-1-600.webp", alt: "Satyam in a dark grey suit and navy tie, against a grey backdrop" },
    { src: "/photos/satyam-2.webp", small: "/photos/satyam-2-600.webp", alt: "Satyam in a white polo shirt, in an office" },
    { src: "/photos/satyam-3.webp", small: "/photos/satyam-3-600.webp", alt: "Satyam in a navy blazer and black shirt, against a grey backdrop" },
    { src: "/photos/satyam-4.webp", small: "/photos/satyam-4-600.webp", alt: "Satyam in a denim jacket, looking to the side with a slight smile" },
    { src: "/photos/satyam-5.webp", small: "/photos/satyam-5-600.webp", alt: "Satyam looking down, chin on his hand, with glowing lines and words like AI, Agents and RAG drawn around his head" },
    { src: "/photos/satyam-6.webp", small: "/photos/satyam-6-600.webp", alt: "Satyam in a cream kurta, smiling and looking down, with lit diyas and marigold garlands behind him" },
  ],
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
