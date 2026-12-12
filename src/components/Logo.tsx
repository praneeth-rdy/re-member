import wordmarkRaw from '../../brand/logo/svg/remember-wordmark-ink.svg?raw'
import shortRaw from '../../brand/logo/svg/remember-short-form.svg?raw'

// "member" (the last ink path) takes the theme's text colour: ink on paper, white on night.
const wordmark = wordmarkRaw
  .replace(/<title>[^<]*<\/title>/, '')
  .replace(/ role="img" aria-label="remember"/, ' aria-hidden="true" focusable="false"')
  .replace(/fill="#14142B"(\/>)(?![\s\S]*fill="#14142B")/, 'fill="currentColor"$1')
const short = shortRaw.replace(/<title>[^<]*<\/title>/, '').replace(/ role="img" aria-label="remember"/, ' aria-hidden="true" focusable="false"')

export function Wordmark({ className = 'h-7' }: { className?: string }) {
  return (
    <span role="img" aria-label="remember" className={`inline-block [&>svg]:h-full [&>svg]:w-auto ${className}`} dangerouslySetInnerHTML={{ __html: wordmark }} />
  )
}

export function ReCard({ className = 'h-8' }: { className?: string }) {
  return <span role="img" aria-label="remember" className={`inline-block [&>svg]:h-full [&>svg]:w-auto ${className}`} dangerouslySetInnerHTML={{ __html: short }} />
}
