import type React from "react"
import { Link } from "react-router-dom"
import { STAMP, type CompanyFile, type FileDoc, type ProjectFile, type RecordFile, type RestrictedFile } from "../../../content/files"
import { Bullets, Chips, Facts, Label, LinkList, Metro, Note } from "./parts"
import Prints from "./Prints"
import VideoFacade from "./VideoFacade"

// The sheets of a case file (docs/v3/CaseFile.dc.html). Each is the content of one tab.

// Long titles get a smaller size, so "Automating data warehouse dashboard…" stays a heading, not a wall.
const titleSize = (title: string) =>
  title.length > 24
    ? "text-[28px] [font-stretch:110%] sm:text-[clamp(36px,4.6vw,60px)] sm:[font-stretch:118%]"
    : "text-[38px] [font-stretch:112%] min-[480px]:text-[44px] sm:text-[clamp(44px,7.5vw,96px)] sm:[font-stretch:125%]"

export const Cover: React.FC<{ doc: FileDoc }> = ({ doc }) => (
  <div className="flex flex-col gap-[30px]">
    <div>
      <p className="mb-2 font-mono text-[13px] text-file-muted">SUBJECT</p>
      <h2 data-sheet-heading="" tabIndex={-1} className={`m-0 leading-[0.95] focus:outline-none font-extrabold tracking-[-0.02em] [overflow-wrap:anywhere] hyphens-auto ${titleSize(doc.title)}`}>{doc.title}</h2>
      <p data-cover-tagline="" className="mt-4 max-w-none text-lg leading-[1.4] font-medium sm:max-w-[68ch] sm:text-[21px]">{doc.tagline}</p>
    </div>
    <dl className="m-0 grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-x-7 gap-y-[18px]">
      {doc.form.map((f) => (
        <div key={f.k}>
          <dt className="font-mono text-[11px] tracking-[0.06em] text-file-muted">{f.k}</dt>
          <dd className="m-0 mt-1.5 border-b border-file-ink pb-1.5 font-mono text-[15px]">{f.v}</dd>
        </div>
      ))}
    </dl>
    <div className="flex flex-wrap items-end justify-between gap-6">
      {doc.tags.length > 0 ? <Chips items={doc.tags} small label="Tags" /> : <span />}
      <p className="m-0 inline-block -rotate-6 border-[3px] border-double border-file-stamp px-4 py-2.5 font-mono text-sm font-medium tracking-[0.1em] text-file-stamp sm:text-base">
        {STAMP[doc.status]}
      </p>
    </div>
  </div>
)

const StackTable: React.FC<{ rows: ProjectFile["stack"] }> = ({ rows }) => (
  <table className="w-full border-collapse text-[15px]">
    <thead>
      <tr>
        <th scope="col" className="border-b border-file-ink pr-3 pb-2 text-left font-mono text-[11px] font-medium text-file-muted">
          TECHNOLOGY
        </th>
        <th scope="col" className="border-b border-file-ink pb-2 text-left font-mono text-[11px] font-medium text-file-muted">
          USED FOR
        </th>
      </tr>
    </thead>
    <tbody>
      {rows.map((r) => (
        <tr key={r.k}>
          <td className="border-b border-file-paper-edge py-2.5 pr-3 align-top font-semibold">{r.k}</td>
          <td className="border-b border-file-paper-edge py-2.5 align-top">{r.v}</td>
        </tr>
      ))}
    </tbody>
  </table>
)

export const ProjectStack: React.FC<{ doc: ProjectFile }> = ({ doc }) => (
  <div className="flex flex-wrap gap-9">
    <div className="min-w-0 flex-[3_1_380px]">
      <Label>STACK</Label>
      {doc.stack.length > 0 ? <StackTable rows={doc.stack} /> : <Chips items={doc.tags} />}
      {doc.kind === "learning" && doc.concepts.length > 0 && (
        <>
          <Label className="mt-7">CONCEPTS I LEARNED</Label>
          <Bullets items={doc.concepts} />
        </>
      )}
    </div>
    {doc.kind === "major" && doc.architecture && (
      <div className="min-w-0 flex-[2_1_260px]">
        <Label>ARCHITECTURE</Label>
        {doc.architecture.system && <p className="mb-[18px] text-[15px] leading-[1.55]">{doc.architecture.system}</p>}
        <Metro nodes={doc.architecture.nodes} label="How it works, in order" />
        <Note className="mt-2">{doc.architecture.note}</Note>
      </div>
    )}
  </div>
)

export const RestrictedStack: React.FC<{ doc: RestrictedFile }> = ({ doc }) => (
  <div>
    <Label>STACK</Label>
    <Chips items={doc.stack} label="Stack" />
    <Label className="mt-[30px]">TOPICS I WORKED ON</Label>
    <Chips items={doc.topics} label="Topics" />
    <Note className="mt-7">Company work: no internal code, data, client names or figures.</Note>
  </div>
)

const Prose: React.FC<{ children?: string }> = ({ children }) => (children ? <p className="mb-6 text-[17px] leading-[1.65]">{children}</p> : null)

export const ProjectBrief: React.FC<{ doc: ProjectFile }> = ({ doc }) => (
  <div className="flex flex-wrap gap-9">
    <div className="min-w-0 max-w-[66ch] flex-[999_1_360px]">
      {doc.problem && (
        <>
          <Label>THE PROBLEM</Label>
          <Prose>{doc.problem}</Prose>
        </>
      )}
      {doc.approach && (
        <>
          <Label>THE APPROACH</Label>
          <Prose>{doc.approach}</Prose>
        </>
      )}
      {doc.highlights.length > 0 && (
        <>
          <Label>HIGHLIGHTS</Label>
          <Bullets items={doc.highlights} />
        </>
      )}
      {doc.learned.length > 0 && (
        <>
          <Label className="mt-6">WHAT I LEARNED</Label>
          <Bullets items={doc.learned} />
        </>
      )}
      {doc.numbers.length > 0 && (
        <>
          <Label className="mt-6">NUMBERS</Label>
          <Bullets items={doc.numbers} />
        </>
      )}
    </div>
    <Facts facts={doc.facts} className="flex-[1_1_220px]" />
  </div>
)

export const RecordBrief: React.FC<{ doc: RecordFile }> = ({ doc }) => (
  <div className="flex flex-wrap gap-9">
    <div className="min-w-0 max-w-[66ch] flex-[999_1_360px]">
      <Prose>{doc.overview}</Prose>
      <LinkList links={doc.links} className="mt-5" />
    </div>
    <Facts facts={doc.facts} className="flex-[1_1_220px]" />
  </div>
)

export const Learned: React.FC<{ doc: RestrictedFile }> = ({ doc }) => (
  <div className="flex flex-wrap gap-9">
    <div className="min-w-0 flex-[3_1_380px]">
      <Label>WHAT I LEARNED</Label>
      <Bullets items={doc.learned} />
      <Label className="mt-7">ARCHITECTURE DECISIONS</Label>
      <Bullets items={doc.decisions} />
      <LinkList links={doc.links} className="mt-6" />
    </div>
    <div className="min-w-0 flex-[2_1_240px]">
      <Label>THE FLOW</Label>
      <Metro nodes={doc.flow.nodes} label="The flow, in order" />
      <Note className="mt-2">{doc.flow.note}</Note>
    </div>
  </div>
)

export const Evidence: React.FC<{ doc: ProjectFile; preview?: boolean }> = ({ doc, preview }) => (
  <div>
    {doc.shots.length > 0 && (
      <>
        <h3 className="sr-only">Screenshots</h3>
        <Prints shots={doc.shots} zoomable={!preview} />
      </>
    )}
    {doc.video && (
      <>
        <Label className="mt-8">DEMO</Label>
        {preview ? <p className="text-file-muted">The video loads on the page.</p> : <VideoFacade youtubeId={doc.video.youtubeId} title={doc.video.title} />}
      </>
    )}
    <Label className="mt-8">LINKS</Label>
    <LinkList links={doc.links} empty="No public link for this one." />
  </div>
)

export const Files: React.FC<{ doc: CompanyFile; linkState?: unknown }> = ({ doc, linkState }) => (
  <div>
    <p className="mb-5 max-w-[62ch] text-base leading-relaxed text-file-muted">
      Each project is its own restricted file: titles are mine, and internal names, code, data and figures stay with the company.
    </p>
    <ol className="m-0 list-none p-0">
      {doc.files.map((f) => (
        <li key={f.path} className="border-t border-file-paper-edge">
          <Link
            to={f.path}
            state={linkState}
            className="group flex flex-wrap items-baseline gap-x-6 gap-y-2 px-1 py-[18px] text-file-ink no-underline hover:bg-file-paper-back focus-visible:bg-file-paper-back"
          >
            <span className="w-20 flex-none font-mono text-xs font-medium">{f.code}</span>
            <span className="min-w-0 flex-[999_1_340px]">
              <span className="block text-[19px] font-bold group-hover:underline">{f.title}</span>
              <span className="mt-1 block text-[15px] leading-normal text-file-muted">{f.tagline}</span>
            </span>
            <span className="flex-none font-mono text-xs text-file-muted">{f.when} →</span>
          </Link>
        </li>
      ))}
    </ol>
  </div>
)
