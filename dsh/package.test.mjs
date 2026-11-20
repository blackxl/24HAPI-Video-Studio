// Checks that every client manifest ships the one shared skill folder and shows
// the same title, description, icon and version. The DSH entry itself needs DSH's
// built-in packages, so it is tested inside DSH.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const json = (path) => JSON.parse(read(path))
const pkg = json('package.json')
const codex = json('plugins/58api-video-studio/.codex-plugin/plugin.json')
const claude = json('plugins/58api-video-studio/.claude-plugin/plugin.json')
const entry = json('.claude-plugin/marketplace.json').plugins[0]

test('every manifest carries the same version', () => {
  assert.equal(codex.version, pkg.version)
  assert.equal(claude.version, pkg.version)
  assert.match(read('plugins/58api-video-studio/skills/58api-video-studio/scripts/studio.mjs'), new RegExp(`PLUGIN_VERSION = "${pkg.version.replace(/\./g, '\\.')}"`))
  assert.match(read('CHANGELOG.md'), new RegExp(`^## ${pkg.version.replace(/\./g, '\\.')} `, 'm'))
})

test('every client shows the same title, description and icon', () => {
  const locale = json('locale/en.json').meta
  const descriptions = [pkg.description, locale.description, claude.description, entry.description, codex.description, codex.interface.shortDescription]
  assert.deepEqual(new Set(descriptions), new Set([pkg.description]))
  const titles = [locale.title, claude.displayName, entry.displayName, codex.interface.displayName, json('.agents/plugins/marketplace.json').interface.displayName]
  assert.deepEqual(new Set(titles), new Set(['58API-Video-Studio']))
  const icon = readFileSync(`${root}/${pkg.icon}`)
  assert.ok(icon.length <= 256 * 1024, 'DSH rejects icons over 256 KiB')
  assert.ok(icon.equals(readFileSync(`${root}/plugins/58api-video-studio/${codex.interface.logo}`)))
  assert.ok(icon.equals(readFileSync(`${root}/plugins/58api-video-studio/${claude.icon}`)))
  // ZCode only shows an https icon from the marketplace entry.
  assert.equal(entry.icon, `https://raw.githubusercontent.com/blackxl/58API-Video-Studio/main/${pkg.icon}`)
})

test('the plugin id and marketplace name are the 58API identifiers', () => {
  for (const id of [pkg.name, codex.name, claude.name, entry.name]) assert.equal(id, '58api-video-studio')
  assert.equal(json('.claude-plugin/marketplace.json').name, '58api-video-plugins')
  assert.equal(json('.agents/plugins/marketplace.json').name, '58api-video-plugins')
})

test('the DSH bundle points at the entry and the shared skill', () => {
  assert.equal(pkg.main, './dsh/index.js')
  assert.ok(existsSync(`${root}/${pkg.dsh.bundle.patch}`))
  assert.match(read('dsh/cordis.patch.yml'), new RegExp(`name: ${pkg.name}\\b`))
  assert.match(read('dsh/index.js'), /\.\.\/plugins\/58api-video-studio\/skills/)
  assert.ok(pkg.exports['./locale/*'])
  for (const path of ['dsh/', 'locale/', 'plugins/58api-video-studio/skills/', pkg.icon]) assert.ok(pkg.files.includes(path), path)
  assert.match(read('plugins/58api-video-studio/skills/58api-video-studio/SKILL.md'), /^---\r?\nname: 58api-video-studio\r?\n/)
  assert.ok(existsSync(`${root}/plugins/58api-video-studio/skills/58api-video-studio/scripts/studio.mjs`), 'the skill folder must be self-contained')
})

test('no request or Key path points at another API site', () => {
  const studio = read('plugins/58api-video-studio/skills/58api-video-studio/scripts/studio.mjs')
  const contract = read('plugins/58api-video-studio/skills/58api-video-studio/scripts/video-contract.mjs')
  const helper = read('plugins/58api-video-studio/skills/58api-video-studio/scripts/configure_access_token.ps1')
  const scripts = studio + contract + helper
  assert.match(studio, /baseUrl: "https:\/\/58api\.net"/)
  assert.match(studio, /homedir\(\), "\.58api"\)/)
  assert.match(studio, /apiKey: \["API58_KEY", "API58_VIDEO_STUDIO_API_KEY"\]/)
  assert.match(studio, /accessToken: \["API58_VIDEO_STUDIO_ACCESS_TOKEN"\]/)
  assert.match(studio, /userId: \["API58_VIDEO_STUDIO_USER_ID"\]/)
  assert.match(contract, /https:\/\/58api\.net\/zh\/docs\/api\/video\/video-api-standard\//)
  assert.doesNotMatch(scripts, /88api\.ai/i)
  assert.doesNotMatch(scripts, /blackdm666/)
  assert.doesNotMatch(scripts, /API88_/)
  assert.doesNotMatch(scripts, /RELAY_88|RELAY_58/)
  assert.doesNotMatch(scripts, /SEEDANCE_STUDIO_/)
  assert.doesNotMatch(scripts, /~\/\.88api/)
  assert.doesNotMatch(scripts, /~\/\.seedance-studio/)
  assert.doesNotMatch(scripts, /LEGACY_CONFIG_PATH/)
  assert.doesNotMatch(scripts, /NANO_CONFIG_PATHS/)
  assert.doesNotMatch(scripts, /seedance-studio/)
  assert.match(studio, /58api-image-gen-config\.json/)
  assert.doesNotMatch(studio, /88api-image-gen-config/)
  assert.doesNotMatch(studio, /nano-banana/)
})
