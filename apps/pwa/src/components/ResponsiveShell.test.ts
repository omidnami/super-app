import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const shellCss = readFileSync(resolve(process.cwd(), '../../packages/ui/web/styles.css'), 'utf8')

describe('responsive PWA shell contract', () => {
  it('uses a desktop sidebar and hides mobile navigation from 900px', () => {
    expect(shellCss).toMatch(/\.ui-shell-content\s*\{[^}]*min-width:\s*0/s)
    expect(shellCss).toMatch(/\.ui-sidebar\s*\{[^}]*position:\s*sticky/s)
    expect(shellCss).toMatch(
      /@media\s*\(min-width:\s*900px\)\s*\{\s*\.ui-mobile-nav\s*\{\s*display:\s*none/s,
    )
  })

  it('uses bottom navigation with safe-area spacing on tablet and mobile', () => {
    expect(shellCss).toMatch(
      /@media\s*\(max-width:\s*899px\)\s*\{\s*\.ui-sidebar\s*\{\s*display:\s*none/s,
    )
    expect(shellCss).toMatch(
      /\.ui-mobile-nav\s*\{[^}]*bottom:\s*calc\(6px\s*\+\s*env\(safe-area-inset-bottom\)\)/s,
    )
    expect(shellCss).toMatch(/\.ui-mobile-nav\s*\{[^}]*min-height:\s*52px/s)
    expect(shellCss).toMatch(
      /@media\s*\(max-width:\s*899px\)[\s\S]*?padding-bottom:\s*calc\(8px\s*\+\s*env\(safe-area-inset-bottom\)\)/,
    )
  })

  it('respects safe areas at the top and bottom of the shell', () => {
    expect(shellCss).toMatch(
      /\.ui-action-bar\s*\{[^}]*top:\s*calc\(6px\s*\+\s*env\(safe-area-inset-top\)\)/s,
    )
    expect(shellCss).toMatch(
      /\.ui-mobile-nav\s*\{[^}]*bottom:\s*calc\(6px\s*\+\s*env\(safe-area-inset-bottom\)\)/s,
    )
  })

  it('stacks inbox filters and narrows content padding on small screens', () => {
    expect(shellCss).toMatch(
      /@media\s*\(max-width:\s*640px\)\s*\{[\s\S]*?\.inbox-selects\s*\{\s*grid-template-columns:\s*1fr/s,
    )
    expect(shellCss).toMatch(
      /@media\s*\(max-width:\s*640px\)\s*\{[\s\S]*?\.ui-shell-body\s*\{\s*padding-inline:\s*12px/s,
    )
  })
})
