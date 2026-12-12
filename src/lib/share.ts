/*
 * Share a stack by link. The stack's cards (never anyone's progress) are compressed into the URL
 * fragment (#...). Browsers never send the fragment to a server, so the cards go from one browser
 * to another without passing through ours, and analytics only ever sees the path /share.
 */
export interface SharedStack {
  name: string
  cards: { question: string; answer: string }[]
}

const toB64Url = (bytes: Uint8Array) => {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
const fromB64Url = (s: string) => {
  const bin = atob(s.replaceAll('-', '+').replaceAll('_', '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const source = new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(bytes)
      c.close()
    },
  })
  const out = source.pipeThrough(stream as unknown as TransformStream<Uint8Array, Uint8Array>)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

export async function encodeShare(stack: SharedStack): Promise<string> {
  const json = JSON.stringify({ v: 1, n: stack.name, c: stack.cards.map((c) => [c.question, c.answer]) })
  const raw = new TextEncoder().encode(json)
  if (typeof CompressionStream !== 'undefined') return 'z' + toB64Url(await pipe(raw, new CompressionStream('deflate-raw')))
  return 'j' + toB64Url(raw)
}

export async function decodeShare(fragment: string): Promise<SharedStack> {
  const kind = fragment[0]
  const body = fragment.slice(1)
  let bytes: Uint8Array = fromB64Url(body)
  if (kind === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'))
  else if (kind !== 'j') throw new Error('bad link')
  const data = JSON.parse(new TextDecoder().decode(bytes)) as { v: number; n: string; c: [string, string][] }
  if (data.v !== 1 || typeof data.n !== 'string' || !Array.isArray(data.c)) throw new Error('bad link')
  return {
    name: data.n.slice(0, 80),
    cards: data.c
      .filter((p) => Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string')
      .map(([question, answer]) => ({ question, answer })),
  }
}

export async function shareUrl(stack: SharedStack): Promise<string> {
  return `${location.origin}/share#${await encodeShare(stack)}`
}
