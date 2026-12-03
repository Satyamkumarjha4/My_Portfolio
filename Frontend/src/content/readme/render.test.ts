import { describe, expect, it } from 'vitest'
import { ID_PREFIX, MAX_HTML_BYTES, MAX_MARKDOWN_BYTES, renderReadme, sanitizeSchema, type RenderContext } from './render'

const ctx: RenderContext = { owner: 'octo', repo: 'Demo_Repo', ref: 'main', dir: '', names: ['Demo_Repo', 'Demo Project'] }
const render = async (md: string, over: Partial<RenderContext> = {}) => (await renderReadme(md, { ...ctx, ...over })).html

const dom = (html: string) => new DOMParser().parseFromString(`<!doctype html><body><div id="root">${html}</div>`, 'text/html').getElementById('root') as HTMLElement
const all = (html: string) => [...dom(html).querySelectorAll('*')]

// Every attribute the output may ever carry. Anything else is a hole in the sanitiser.
const ALLOWED_ATTRIBUTES = new Set([
  'id', 'href', 'src', 'alt', 'title', 'class', 'width', 'height', 'align', 'target', 'rel', 'loading', 'decoding', 'referrerpolicy',
  'type', 'disabled', 'checked', 'colspan', 'rowspan', 'scope', 'start', 'open', 'dir', 'lang', 'name', 'abbr', 'headers', 'span',
  'valign', 'border', 'cellpadding', 'cellspacing', 'datetime', 'axis', 'aria-label', 'aria-labelledby', 'aria-describedby', 'data-footnote-ref', 'data-footnote-backref', 'data-footnotes',
])
const FORBIDDEN_TAGS = ['script', 'iframe', 'frame', 'frameset', 'object', 'embed', 'svg', 'math', 'style', 'link', 'meta', 'base', 'form', 'button', 'textarea', 'select', 'option', 'video', 'audio', 'source', 'picture', 'canvas', 'applet', 'noscript', 'template', 'title', 'head', 'body', 'html']

// What an output must never contain, whatever the input was.
const expectSafe = (html: string) => {
  const elements = all(html)
  for (const el of elements) {
    expect(FORBIDDEN_TAGS, `<${el.tagName.toLowerCase()}> must not survive`).not.toContain(el.tagName.toLowerCase())
    for (const attr of el.getAttributeNames()) {
      expect(attr.startsWith('on'), `${attr} is an event handler`).toBe(false)
      expect(attr, `${attr} on <${el.tagName.toLowerCase()}> is not allowed`).not.toBe('style')
      expect(ALLOWED_ATTRIBUTES.has(attr), `unexpected attribute ${attr} on <${el.tagName.toLowerCase()}>`).toBe(true)
    }
    for (const attr of ['href', 'src']) {
      const value = el.getAttribute(attr)
      if (value === null) continue
      const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value.replace(/[\p{Cc}\s]/gu, ''))?.[1]?.toLowerCase()
      if (attr === 'src') expect(['http', 'https'], `src=${value}`).toContain(scheme)
      else expect(['http', 'https', 'mailto', undefined], `href=${value}`).toContain(scheme)
    }
    // ids and anchor names are always prefixed
    for (const attr of ['id', 'name']) {
      const value = el.getAttribute(attr)
      if (value !== null) expect(value.startsWith(ID_PREFIX), `${attr}="${value}"`).toBe(true)
    }
  }
  // No comments either (a conditional comment can hide markup from one parser and not another).
  const walker = document.createTreeWalker(dom(html), NodeFilter.SHOW_COMMENT)
  expect(walker.nextNode(), 'an HTML comment survived').toBeNull()
}

describe('XSS: nothing executable survives', () => {
  const attacks: Record<string, string> = {
    'script tag': '<script>alert(1)</script>',
    'script tag with src': '<script src="https://evil.example/x.js"></script>',
    'script in a paragraph': 'hello <script>alert(1)</script> world',
    'uppercase / odd-cased script': '<ScRiPt>alert(1)</sCrIpT>',
    'script with a null byte': '<scr\u0000ipt>alert(1)</scr\u0000ipt>',
    'unclosed script': '<script>alert(1)',
    'img onerror': '<img src=x onerror=alert(1)>',
    'img onerror, quoted': '<img src="x" onerror="alert(document.cookie)">',
    'img onload': '<img src="https://example.com/a.png" onload="alert(1)">',
    'onclick on a link': '<a href="https://example.com" onclick="alert(1)">x</a>',
    'onmouseover on a paragraph': '<p onmouseover="alert(1)">hover</p>',
    'onfocus with autofocus': '<input autofocus onfocus=alert(1)>',
    'details ontoggle': '<details open ontoggle=alert(1)><summary>x</summary></details>',
    'body onload': '<body onload=alert(1)>',
    'javascript: link in html': '<a href="javascript:alert(1)">x</a>',
    'javascript: link in markdown': '[x](javascript:alert(1))',
    'javascript: link, odd case': '<a href="JaVaScRiPt:alert(1)">x</a>',
    'javascript: link with a tab': '<a href="java\tscript:alert(1)">x</a>',
    'javascript: link with a newline': '<a href="java\nscript:alert(1)">x</a>',
    'javascript: link with leading space': '<a href="   javascript:alert(1)">x</a>',
    'javascript: link with entities': '<a href="&#106;avascript&#58;alert(1)">x</a>',
    'javascript: link with hex entities': '<a href="&#x6A;avascript:alert(1)">x</a>',
    'javascript: reference link': '[x][1]\n\n[1]: javascript:alert(1)',
    'javascript: in an image': '![x](javascript:alert(1))',
    'vbscript: link': '<a href="vbscript:msgbox(1)">x</a>',
    'data: link': '<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">x</a>',
    'data: link in markdown': '[x](data:text/html,<script>alert(1)</script>)',
    'data: image': '<img src="data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+">',
    'data: image in markdown': '![x](data:image/svg+xml,<svg onload=alert(1)>)',
    'file: link': '<a href="file:///etc/passwd">x</a>',
    'blob: link': '<a href="blob:https://example.com/x">x</a>',
    'iframe': '<iframe src="https://evil.example"></iframe>',
    'iframe srcdoc': '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
    'iframe with fallback text': '<iframe src="x">fallback</iframe>',
    'frameset': '<frameset><frame src="https://evil.example"></frameset>',
    'object': '<object data="https://evil.example/x.swf"></object>',
    'embed': '<embed src="https://evil.example/x.swf">',
    'applet': '<applet code="x"></applet>',
    'svg with script': '<svg><script>alert(1)</script></svg>',
    'svg onload': '<svg onload=alert(1)></svg>',
    'svg with foreignObject': '<svg><foreignObject><iframe src="https://evil.example"></iframe></foreignObject></svg>',
    'svg use': '<svg><use href="data:image/svg+xml,<svg id=x onload=alert(1)>#x"/></svg>',
    'math': '<math><mtext><script>alert(1)</script></mtext></math>',
    'style tag': '<style>body{background:url(https://evil.example/x)}</style>',
    'style attribute': '<p style="background:url(https://evil.example/x)">x</p>',
    'style attribute with expression': '<div style="width:expression(alert(1))">x</div>',
    'img with style': '<img src="https://example.com/a.png" style="position:fixed;top:0;left:0;width:100%;height:100%">',
    'link tag': '<link rel="stylesheet" href="https://evil.example/x.css">',
    'meta refresh': '<meta http-equiv="refresh" content="0;url=https://evil.example">',
    'base tag': '<base href="https://evil.example/">',
    'form': '<form action="https://evil.example" method="post"><input name="password"><button>Log in</button></form>',
    'form with formaction': '<button formaction="https://evil.example">x</button>',
    'text input': '<input type="text" name="q">',
    'password input': '<input type="password">',
    'hidden input': '<input type="hidden" name="x" value="y">',
    'textarea': '<textarea>x</textarea>',
    'select': '<select><option>x</option></select>',
    'video with onerror': '<video><source src="x" onerror="alert(1)"></video>',
    'audio onerror': '<audio src="x" onerror="alert(1)"></audio>',
    'picture with source': '<picture><source srcset="javascript:alert(1)"><img src="https://example.com/a.png"></picture>',
    'srcset': '<img src="https://example.com/a.png" srcset="https://evil.example/a.png 2x">',
    'ping attribute': '<a href="https://example.com" ping="https://evil.example/track">x</a>',
    'meta tag in body': '<meta charset="utf-7">',
    'html comment with script': '<!-- <script>alert(1)</script> -->',
    'conditional comment': '<!--[if IE]><script>alert(1)</script><![endif]-->',
    'cdata': '<![CDATA[<script>alert(1)</script>]]>',
    'mutation xss, noscript': '<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
    'mutation xss, svg + style': '<svg></p><style><a id="</style><img src=1 onerror=alert(1)>">',
    'nested broken tags': '<<script>script>alert(1)<</script>/script>',
    'closing tag trick': '<a href="x"><script>alert(1)</script></a>',
    'target=_blank without rel': '<a href="https://example.com" target="_blank">x</a>',
    'target set to a frame name': '<a href="https://example.com" target="evilframe">x</a>',
    'attribute with backticks': '<img src=`x` onerror=alert(1)>',
    'attribute injection': '<img src="x" alt="y" onerror="alert(1)" "x=1">',
    'slash instead of space': '<img/src=x/onerror=alert(1)>',
    'raw html in a table cell': '| a |\n|---|\n| <img src=x onerror=alert(1)> |',
    'raw html in a heading': '# <img src=x onerror=alert(1)>',
    'raw html in a list': '- <a href="javascript:alert(1)">x</a>',
    'raw html in a blockquote': '> <iframe src="https://evil.example"></iframe>',
    'html in a link title': '[x](https://example.com "<script>alert(1)</script>")',
    'html in image alt': '![<script>alert(1)</script>](https://example.com/a.png)',
    'quote breaking out of alt': '![x" onerror="alert(1)](https://example.com/a.png)',
    'autolink to javascript:': '<javascript:alert(1)>',
    'footnote with script': 'Text[^1]\n\n[^1]: <script>alert(1)</script>',
    'code fence claiming a script': '```html\n<script>alert(1)</script>\n```',
    'code fence with a hostile language name': '```"><img src=x onerror=alert(1)>\ncode\n```',
    'inline code': '`<img src=x onerror=alert(1)>`',
    'a class that styles the page': '<div class="fixed inset-0 z-50 bg-black">cover</div>',
    'accesskey / tabindex': '<a href="https://example.com" accesskey="x" tabindex="1">x</a>',
    'aria-labelledby pointing at the page': '<div aria-labelledby="projects-heading">x</div>',
    'id taking over the page': '<div id="projects">x</div><h2 id="skills">y</h2><a name="top">z</a>',
    'dom clobbering of document properties': '<img name="getElementById" src="https://example.com/a.png"><form id="x"><input name="attributes"></form>',
  }

  for (const [name, input] of Object.entries(attacks)) {
    it(`${name}`, async () => {
      expectSafe(await render(input))
    })
  }

  it('the same attacks inside a README that also has ordinary content produce only ordinary content', async () => {
    const html = await render(`# Demo_Repo\n\n## Install\n\n\`\`\`bash\nnpm i\n\`\`\`\n\n${Object.values(attacks).join('\n\n')}\n\nThe end.`)
    expectSafe(html)
    expect(html).toContain('Install')
    expect(html).toContain('The end.')
    expect(html).toContain('npm')
  })

  it('code that merely contains markup is shown as text, never as markup', async () => {
    const html = await render('```html\n<script>alert(1)</script>\n<img src=x onerror=alert(1)>\n```')
    const root = dom(html)
    expect(root.querySelector('script, img')).toBeNull()
    expect(root.querySelector('pre code')?.textContent).toContain('<script>alert(1)</script>')
    expect(html).toContain('&#x3C;') // escaped, not parsed
  })

  it('does not throw on malformed or hostile input', async () => {
    for (const input of ['', '<', '<<<>>>', '&', '&#x110000;', '\u0000', '<a href=', '[', '](', '```', '<img src="x', '\uD800', 'x'.repeat(50_000), '<div>'.repeat(100), '> '.repeat(100) + 'deep']) {
      await expect(render(input)).resolves.toBeTypeOf('string')
    }
  })

  it('absurdly deep nesting is refused with a clear error (the build script keeps the old copy) instead of crashing the process', async () => {
    await expect(render('<div>'.repeat(20_000))).rejects.toThrow('nested too deeply')
  })

  it('the allowlist itself: no script-capable or form tags, no event handlers, no style', () => {
    const tags = sanitizeSchema.tagNames ?? []
    for (const t of ['script', 'iframe', 'object', 'embed', 'svg', 'math', 'style', 'form', 'button', 'textarea', 'select', 'link', 'meta', 'base', 'picture', 'source', 'video', 'audio', 'canvas']) {
      expect(tags, t).not.toContain(t)
    }
    const flat = JSON.stringify(sanitizeSchema.attributes)
    expect(flat).not.toMatch(/"on[a-z]+"/i)
    expect(flat).not.toContain('"style"')
    expect(flat).not.toContain('srcSet')
    expect(flat).not.toContain('action')
    expect(sanitizeSchema.protocols).toEqual({ href: ['http', 'https', 'mailto'], src: ['http', 'https'] })
    expect(sanitizeSchema.clobberPrefix).toBe(ID_PREFIX)
    expect(sanitizeSchema.strip).toEqual(expect.arrayContaining(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'form']))
  })
})

describe('ids cannot take over the page', () => {
  it('a README heading "Features" gets id="readme-features", not id="features"', async () => {
    const html = await render('## Features\n\ntext')
    expect(html).toContain('id="readme-features"')
    expect(dom(html).querySelector('#features')).toBeNull()
  })

  it('prefixes every id and anchor name, whatever the README tries to claim', async () => {
    const html = await render('<div id="projects">a</div>\n\n<h2 id="skills-heading">b</h2>\n\n<a name="top"></a>\n\n## About\n\n## Contact\n\n## Readme\n\n## Top')
    const ids = all(html).flatMap((el) => [el.getAttribute('id'), el.getAttribute('name')]).filter(Boolean) as string[]
    expect(ids.length).toBeGreaterThanOrEqual(6)
    for (const id of ids) expect(id.startsWith('readme-'), id).toBe(true)
    for (const page of ['projects', 'skills', 'about', 'contact', 'top', 'readme', 'main-content', 'from-the-repository', 'page-end']) {
      expect(dom(html).querySelector(`[id="${page}"]`), `#${page}`).toBeNull()
    }
  })

  it('a heading named like a page id does not collide with the README section\'s own ids', async () => {
    const html = await render('## Heading\n\n## From the repository\n\n## Readme')
    const ids = all(html).map((e) => e.id).filter(Boolean)
    expect(ids).toEqual(['readme-heading', 'readme-from-the-repository', 'readme-readme'])
    expect(ids).not.toContain('from-the-repository')
    expect(ids).not.toContain('readme')
  })

  it('repeated headings get distinct ids', async () => {
    const html = await render('## Setup\n\n## Setup\n\n## Setup')
    expect(all(html).map((e) => e.id)).toEqual(['readme-setup', 'readme-setup-1', 'readme-setup-2'])
  })

  it('links to #anchors point at the prefixed ids, so a table of contents works', async () => {
    const html = await render('## Contents\n\n- [Setup & Install](#setup--install)\n- [Usage](#usage)\n\n## Setup & Install\n\n## Usage')
    const root = dom(html)
    const hrefs = [...root.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs).toEqual(['#readme-setup--install', '#readme-usage'])
    for (const href of hrefs) expect(root.querySelector(`[id="${(href as string).slice(1)}"]`), href as string).not.toBeNull()
    for (const a of root.querySelectorAll('a')) expect(a.hasAttribute('target')).toBe(false) // in-page: same tab
  })

  it('ARIA references are prefixed too', async () => {
    const html = await render('<a href="https://example.com" aria-labelledby="projects-heading">x</a>')
    expect(html).toContain('aria-labelledby="readme-projects-heading"')
  })
})

describe('relative links and images', () => {
  it('rewrites markdown images to raw.githubusercontent.com and links to github.com/blob', async () => {
    const root = dom(await render('![shot](docs/shot.png)\n\n[guide](docs/GUIDE.md)'))
    expect(root.querySelector('img')?.getAttribute('src')).toBe('https://raw.githubusercontent.com/octo/Demo_Repo/main/docs/shot.png')
    expect(root.querySelector('a')?.getAttribute('href')).toBe('https://github.com/octo/Demo_Repo/blob/main/docs/GUIDE.md')
  })

  it('rewrites images and links written as raw HTML (a README that is all raw HTML)', async () => {
    const html = await render('<p align="center"><img src="./assets/logo.png" width="120" alt="logo"></p>\n\n<a href="CONTRIBUTING.md"><img src="badge.svg" alt="b"></a>\n\n<h1 align="center"># Demo</h1>')
    const root = dom(html)
    expect([...root.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual([
      'https://raw.githubusercontent.com/octo/Demo_Repo/main/assets/logo.png',
      'https://raw.githubusercontent.com/octo/Demo_Repo/main/badge.svg',
    ])
    expect(root.querySelector('a')?.getAttribute('href')).toBe('https://github.com/octo/Demo_Repo/blob/main/CONTRIBUTING.md')
    expect(root.querySelector('img')?.getAttribute('width')).toBe('120')
    expect(root.querySelector('p')?.getAttribute('align')).toBe('center')
  })

  it('resolves ./, ../ and /root-relative paths against the README\'s folder', async () => {
    const root = dom(await render('![a](./a.png) ![b](../b.png) ![c](/c.png) ![d](sub/../d.png)', { dir: 'apps/web', ref: 'v1.2' }))
    expect([...root.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual([
      'https://raw.githubusercontent.com/octo/Demo_Repo/v1.2/apps/web/a.png',
      'https://raw.githubusercontent.com/octo/Demo_Repo/v1.2/apps/b.png',
      'https://raw.githubusercontent.com/octo/Demo_Repo/v1.2/c.png',
      'https://raw.githubusercontent.com/octo/Demo_Repo/v1.2/apps/web/d.png',
    ])
  })

  it('keeps a query string and a #fragment on a relative link', async () => {
    const root = dom(await render('[x](docs/a.md?plain=1#usage)'))
    expect(root.querySelector('a')?.getAttribute('href')).toBe('https://github.com/octo/Demo_Repo/blob/main/docs/a.md?plain=1#usage')
  })

  it('encodes spaces and odd characters in file names', async () => {
    const root = dom(await render('![x](<my shot (1).png>)'))
    expect(root.querySelector('img')?.getAttribute('src')).toBe('https://raw.githubusercontent.com/octo/Demo_Repo/main/my%20shot%20(1).png')
  })

  it('refuses a path that climbs out of the repository', async () => {
    const root = dom(await render(String.raw`![x](../../../../other/repo/x.png) [y](../../../../../evil/page) <img src="..\..\..\..\x.png"> <img src="/../../x.png">`, { dir: 'a' }))
    for (const img of root.querySelectorAll('img')) expect(img.hasAttribute('src')).toBe(false)
    expect(root.querySelector('a')?.hasAttribute('href')).toBe(false)
    expect(root.querySelectorAll('img')).toHaveLength(3)
  })

  it('does not let a backslash or a protocol-relative path escape to another host', async () => {
    const root = dom(await render(String.raw`<img src="\\evil.example\x.png"> ![b](//evil.example/x.png) <a href="\\evil.example">c</a> [d](//evil.example/page)`))
    expect([...root.querySelectorAll('img')].map((i) => i.getAttribute('src'))).toEqual(['https://evil.example/x.png', 'https://evil.example/x.png'])
    expect([...root.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual(['https://evil.example/', 'https://evil.example/page'])
    // they are plain https links to a host the README names, like any external link, and never relative to our page
    for (const a of root.querySelectorAll('a')) expect(a.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('leaves absolute https images alone', async () => {
    const root = dom(await render('![b](https://img.shields.io/badge/a-b-green)'))
    expect(root.querySelector('img')?.getAttribute('src')).toBe('https://img.shields.io/badge/a-b-green')
  })

  it('external links open in a new tab with rel="noopener noreferrer"; mailto stays in place', async () => {
    const root = dom(await render('[a](https://example.com) [b](docs/x.md) [c](mailto:me@example.com)'))
    const [a, b, c] = [...root.querySelectorAll('a')]
    for (const link of [a, b]) {
      expect(link.getAttribute('target')).toBe('_blank')
      expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    }
    expect(c.getAttribute('href')).toBe('mailto:me@example.com')
    expect(c.hasAttribute('target')).toBe(false)
  })

  it('an author-supplied target or rel is replaced, never trusted', async () => {
    const root = dom(await render('<a href="https://example.com" target="_top" rel="opener">x</a>'))
    expect(root.querySelector('a')?.getAttribute('target')).toBe('_blank')
    expect(root.querySelector('a')?.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('every image is lazy, async and sends no referrer', async () => {
    const root = dom(await render('![a](x.png) ![b](https://example.com/y.png) <img src="z.png" loading="eager">'))
    for (const img of root.querySelectorAll('img')) {
      expect(img.getAttribute('loading')).toBe('lazy')
      expect(img.getAttribute('decoding')).toBe('async')
      expect(img.getAttribute('referrerpolicy')).toBe('no-referrer')
    }
  })

  it('encodes a ref or folder with odd characters', async () => {
    const root = dom(await render('![a](x.png)', { ref: 'feature/new thing', dir: 'my docs' }))
    expect(root.querySelector('img')?.getAttribute('src')).toBe('https://raw.githubusercontent.com/octo/Demo_Repo/feature/new%20thing/my%20docs/x.png')
  })
})

describe('headings', () => {
  it('drops a leading title that is the repository name', async () => {
    const html = await render('# Demo_Repo\n\nIntro text.\n\n## Install')
    expect(html).not.toContain('Demo_Repo')
    expect(html.startsWith("<p>Intro text.</p>")).toBe(true)
  })

  it('drops it when it matches the project title, ignoring case and punctuation', async () => {
    const html = await render('# demo   project!\n\nText')
    expect(html).not.toMatch(/<h[1-6]/)
  })

  it('drops a title written as raw HTML', async () => {
    expect(await render('<h1>Demo_Repo</h1>\n\ntext')).not.toContain('<h')
  })

  it('keeps a leading title that is something else, and keeps a later h1', async () => {
    const html = await render('# A different title\n\n# Demo_Repo')
    expect(html).toContain('A different title')
    expect(html).toContain('Demo_Repo')
  })

  it('only the very first thing can be dropped (not an h1 after other content)', async () => {
    const html = await render('Some text first.\n\n# Demo_Repo')
    expect(html).toContain('Demo_Repo')
  })

  it('demotes h1..h6 by two levels under the page\'s h2, capped at h6', async () => {
    const html = await render('# A\n\n## B\n\n### C\n\n#### D\n\n##### E\n\n###### F', { names: [] })
    expect([...dom(html).querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => h.tagName)).toEqual(['H3', 'H4', 'H5', 'H6', 'H6', 'H6'])
  })

  it('never produces an h1 or h2 (the page owns those)', async () => {
    const html = await render('# One\n\n## Two\n\n<h1>Three</h1>\n\n<h2>Four</h2>\n\nSetext\n===\n\nSetext 2\n---', { names: [] })
    expect(dom(html).querySelectorAll('h1, h2')).toHaveLength(0)
  })

  it('reports the headings, with prefixed ids and demoted depths', async () => {
    const r = await renderReadme('# Title\n\n## Usage\n\n### Detail', { ...ctx, names: [] })
    expect(r.headings).toEqual([
      { id: 'readme-title', text: 'Title', depth: 3 },
      { id: 'readme-usage', text: 'Usage', depth: 4 },
      { id: 'readme-detail', text: 'Detail', depth: 5 },
    ])
  })
})

describe('markdown features', () => {
  it('renders GitHub tables, task lists, strikethrough and bare links', async () => {
    const html = await render('| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n- [ ] todo\n\n~~old~~\n\nhttps://example.com/page')
    const root = dom(html)
    expect(root.querySelector('table th')?.textContent).toBe('a')
    expect([...root.querySelectorAll('input[type=checkbox]')].map((i) => (i as HTMLInputElement).checked)).toEqual([true, false])
    for (const input of root.querySelectorAll('input')) expect(input.hasAttribute('disabled')).toBe(true)
    expect(root.querySelector('del')?.textContent).toBe('old')
    expect(root.querySelector('a')?.getAttribute('href')).toBe('https://example.com/page')
    expectSafe(html)
  })

  it('keeps <details> and <summary>, which READMEs use for long sections', async () => {
    const root = dom(await render('<details>\n<summary>More</summary>\n\nhidden **text**\n\n</details>'))
    expect(root.querySelector('details > summary')?.textContent).toBe('More')
    expect(root.querySelector('details strong')?.textContent).toBe('text')
  })

  it('keeps align on paragraphs, divs and images, and width / height on images', async () => {
    const root = dom(await render('<div align="center"><img src="a.png" width="100" height="50" align="left"></div>'))
    expect(root.querySelector('div')?.getAttribute('align')).toBe('center')
    const img = root.querySelector('img') as HTMLImageElement
    expect([img.getAttribute('width'), img.getAttribute('height'), img.getAttribute('align')]).toEqual(['100', '50', 'left'])
  })

  it('drops other classes an author writes (they could style the page), but keeps language-* on code', async () => {
    const html = await render('<span class="text-red-500 fixed">x</span>\n\n```python\nprint(1)\n```')
    const root = dom(html)
    expect(root.querySelector('span.text-red-500, .fixed')).toBeNull()
    expect(root.querySelector('code')?.className).toContain('language-python')
  })

  it('falls back to a picture\'s img, and drops srcset', async () => {
    const root = dom(await render('<picture><source srcset="dark.png" media="(prefers-color-scheme: dark)"><img src="light.png" alt="logo"></picture>'))
    expect(root.querySelector('picture, source')).toBeNull()
    expect(root.querySelector('img')?.getAttribute('src')).toBe('https://raw.githubusercontent.com/octo/Demo_Repo/main/light.png')
  })

  it('keeps GFM footnotes working, with prefixed ids', async () => {
    const html = await render('Text[^1]\n\n[^1]: The note.')
    expect(html).toContain('The note.')
    expectSafe(html)
  })
})

describe('syntax highlighting', () => {
  it('adds hljs- classes to fenced code with a known language, and no inline styles', async () => {
    const html = await render('```js\nconst x = 1 // note\n```')
    expect(html).toContain('hljs-keyword')
    expect(html).toContain('hljs-number')
    expect(html).toContain('hljs-comment')
    expect(html).not.toContain('style=')
  })

  it('leaves unknown languages and unlabelled blocks as plain code, without failing', async () => {
    const html = await render('```nosuchlang\nfoo bar\n```\n\n```\nplain\n```')
    expect(html).toContain('foo bar')
    expect(html).toContain('plain')
    expect(html).not.toContain('hljs-keyword')
  })

  it('highlights after sanitising: the highlighter\'s own classes stay, and what it wraps is still escaped text', async () => {
    const html = await render('```js\nconst s = "<script>alert(1)</script>"\n```')
    expect(html).toContain('hljs-string')
    expect(dom(html).querySelector('script')).toBeNull()
    expect(dom(html).querySelector('pre')?.textContent).toContain('<script>alert(1)</script>')
  })

  it('an author cannot smuggle hljs classes onto other elements', async () => {
    const root = dom(await render('<span class="hljs-keyword">x</span>'))
    expect(root.querySelector('.hljs-keyword')).toBeNull()
  })
})

describe('result facts', () => {
  it('counts visible text without the dropped title, and without markup', async () => {
    const r = await renderReadme('# Demo_Repo\n\nHello **world**', ctx)
    expect(r.textLength).toBe('Hello world'.length)
  })

  it('a README that is only its title has no text (the empty "# AI_Projects" case)', async () => {
    const r = await renderReadme('# AI_Projects', { ...ctx, repo: 'AI_Projects', names: ['AI_Projects'] })
    expect(r.textLength).toBe(0)
    expect(r.html).toBe('')
  })

  it('exports the size limits the script applies', () => {
    expect(MAX_MARKDOWN_BYTES).toBe(100_000)
    expect(MAX_HTML_BYTES).toBe(150_000)
  })
})
