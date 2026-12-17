// Monta public/renderai-sketchup.rbz, que é um zip com a pasta desta extensão.
import { readFileSync, writeFileSync } from 'node:fs'
import { strToU8, zipSync } from 'fflate'
import sharp from 'sharp'

const here = new URL('.', import.meta.url)
const read = (name) => readFileSync(new URL(name, here), 'utf8')

const version = read('renderai.rb').match(/VERSION = '([\d.]+)'/)[1]
const site = read('../src/lib/plugin.ts').match(/PLUGIN_VERSION = '([\d.]+)'/)[1]
if (version !== site) throw new Error(`Versões diferentes: renderai.rb ${version}, src/lib/plugin.ts ${site}`)

const mark = (size) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size * 8}" height="${size * 8}">
  <path d="M3 3.75h9v16.5H3z" fill="#fff" stroke="#121211" stroke-width="1.5"/>
  <path d="M12 3h9.5v18H12z" fill="#121211"/><circle cx="16.75" cy="9" r="2.6" fill="#c2492a"/></svg>`)).resize(size, size).png().toBuffer()

const mtime = new Date('2026-01-01T12:00:00')
const files = {
  'renderai.rb': strToU8(read('renderai.rb')),
  'renderai/main.rb': strToU8(read('renderai/main.rb')),
  'renderai/icone-24.png': new Uint8Array(await mark(24)),
  'renderai/icone-32.png': new Uint8Array(await mark(32)),
}
writeFileSync(new URL('../public/renderai-sketchup.rbz', here), zipSync(files, { level: 9, mtime }))
console.log(`renderai-sketchup.rbz ${version}`)
