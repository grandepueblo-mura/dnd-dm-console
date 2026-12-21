// Web 版の裏方。(1) アプリ本体を覚えてオフラインでも開けるようにする (2) 素材の画像と音を、ブラウザの中の保存場所から渡す
const CACHE = 'dm-console-1aa21b12f517'
const FILES = ["assets/bundler-CrTmE-VU.js","assets/index-BXs_ku8T.js","assets/index-D49GFY9G.css","assets/main-DiFrY7kL.js","assets/main-w9XqQsxt.css","assets/sqlite.worker-8Jn_--Pa.js","assets/sqlite3-1OfyVWLO.wasm","assets/sqlite3-opfs-async-proxy-DZfWh9lZ.js","assets/sqlite3-worker1-Bs7hAJ0B.js","icon.png","index.html","manifest.webmanifest","peerjs.min.js","player.html"]
const BASE = new URL('./', self.location.href).href

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(BASE + f, { cache: 'reload' })))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // 1つ前の版は残す（開いている途中の古い画面が、残りのファイルを読めるように）
    const old = (await caches.keys()).filter((k) => k.startsWith('dm-console-') && k !== CACHE)
    for (const k of old.slice(0, -1)) await caches.delete(k)
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', (e) => {
  const url = e.request.url.split(/[?#]/)[0]
  if (e.request.method !== 'GET' || !url.startsWith(BASE)) return
  if (url.startsWith(`${BASE}asset/`)) { e.respondWith(asset(e.request, url)); return }
  e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(url === BASE ? `${BASE}index.html` : url)) ?? (await caches.match(url)) ?? fetch(e.request)))
})

const TYPES = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', avif: 'image/avif',
  mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac', opus: 'audio/ogg', webm: 'audio/webm',
}

/** asset/<W:\素材\地図\村.png を URL 用に直したもの> */
async function asset(request, url) {
  try {
    const path = decodeURIComponent(url.slice(`${BASE}asset/`.length))
    const parts = path.replace(/\//g, '\\').split('\\').filter(Boolean)
    if (parts.shift().toUpperCase() !== 'W:') throw 0
    let dir = await navigator.storage.getDirectory()
    for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p)
    const file = await (await dir.getFileHandle(parts[parts.length - 1])).getFile()
    const type = TYPES[file.name.split('.').pop().toLowerCase()] ?? 'application/octet-stream'
    const headers = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' }
    const r = request.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/)
    if (!r) return new Response(file, { headers: { ...headers, 'Content-Length': file.size } })
    const from = r[1] ? Number(r[1]) : Math.max(0, file.size - Number(r[2]))
    const to = Math.min(r[1] && r[2] ? Number(r[2]) : file.size - 1, file.size - 1)
    if (from > to) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${file.size}` } })
    return new Response(file.slice(from, to + 1), {
      status: 206, headers: { ...headers, 'Content-Length': to - from + 1, 'Content-Range': `bytes ${from}-${to}/${file.size}` },
    })
  } catch {
    return new Response('', { status: 404 })
  }
}
