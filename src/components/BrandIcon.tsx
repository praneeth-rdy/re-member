const raw = import.meta.glob('../../brand/icons/svg/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const ICONS: Record<string, string> = {}
for (const [path, svg] of Object.entries(raw)) {
  const name = path.split('/').pop()!.replace('.svg', '')
  // recolour through stroke (brand rule); review fills and the red margin line stay as drawn
  ICONS[name] = svg
    .replace(/<title>[^<]*<\/title>/, '')
    .replace(/ role="img" aria-label="[^"]*"/, ' aria-hidden="true" focusable="false"')
    .replaceAll('stroke="#14142B"', 'stroke="currentColor"')
}

export type BrandIconName =
  | 'almost' | 'card' | 'due' | 'export' | 'flip' | 'forgot' | 'import' | 'mix'
  | 'nailed-it' | 'retire' | 'shaky' | 'share' | 'shuffle' | 'stack' | 'streak' | 'strength'

export function BrandIcon({ name, className = 'size-6' }: { name: BrandIconName; className?: string }) {
  return <span className={`inline-block shrink-0 [&>svg]:size-full ${className}`} dangerouslySetInnerHTML={{ __html: ICONS[name] ?? '' }} />
}
