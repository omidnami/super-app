import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import indexHtml from '../../index.html?raw'
import manifestSource from '../../public/manifest.webmanifest?raw'

type ManifestIcon = {
  src: string
  sizes: string
  type: string
  purpose: string
}

type Manifest = {
  name: string
  short_name: string
  description: string
  lang: string
  dir: string
  start_url: string
  scope: string
  display: string
  theme_color: string
  background_color: string
  icons: ManifestIcon[]
}

const manifest = JSON.parse(manifestSource) as Manifest
const publicDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../../public')

function readPublicFile(path: string): Buffer {
  return readFileSync(resolve(publicDirectory, `.${path}`))
}

function expectPngSize(path: string, width: number, height: number): void {
  const bytes = readPublicFile(path)
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  expect(bytes.readUInt32BE(16)).toBe(width)
  expect(bytes.readUInt32BE(20)).toBe(height)
}

describe('PWA manifest and shell metadata', () => {
  it('declares a Persian RTL standalone app with the required shell fields', () => {
    expect(manifest).toMatchObject({
      name: 'سوپرآپ',
      short_name: 'سوپرآپ',
      lang: 'fa',
      dir: 'rtl',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      theme_color: '#F97316',
      background_color: '#F7F8FA',
    })
    expect(manifest.description.trim().length).toBeGreaterThan(0)
  })

  it.each([
    { src: '/icons/icon-192.png', sizes: '192x192', purpose: 'any' },
    { src: '/icons/icon-512.png', sizes: '512x512', purpose: 'any' },
    { src: '/icons/icon-maskable-192.png', sizes: '192x192', purpose: 'maskable' },
    { src: '/icons/icon-maskable-512.png', sizes: '512x512', purpose: 'maskable' },
  ])('declares the $purpose $sizes PNG icon', (expected) => {
    expect(manifest.icons).toContainEqual({
      ...expected,
      type: 'image/png',
    })
    const [width, height] = expected.sizes.split('x').map(Number)
    expectPngSize(expected.src, width!, height!)
  })

  it('includes a correctly sized Apple touch icon and local favicon', () => {
    expectPngSize('/icons/apple-touch-icon.png', 180, 180)
    expect(readPublicFile('/icons/icon.svg').byteLength).toBeGreaterThan(0)
  })

  it('links the manifest and icons and supplies install metadata in index.html', () => {
    const document = new DOMParser().parseFromString(indexHtml, 'text/html')

    expect(document.documentElement.lang).toBe('fa')
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.title).toBe(manifest.name)
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      manifest.description,
    )
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      manifest.theme_color,
    )
    expect(
      document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute('content'),
    ).toBe('yes')
    expect(
      document.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute('content'),
    ).toBe(manifest.short_name)
    expect(
      document
        .querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')
        ?.getAttribute('content'),
    ).toBe('default')
    expect(document.querySelector('link[rel="manifest"]')?.getAttribute('href')).toBe(
      '/manifest.webmanifest',
    )
    expect(document.querySelector('link[rel="icon"]')?.getAttribute('href')).toBe('/icons/icon.svg')
    expect(document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href')).toBe(
      '/icons/apple-touch-icon.png',
    )
  })
})
