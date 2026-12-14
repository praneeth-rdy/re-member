import { describe, expect, it } from 'vitest'
import { authCookieName, hasAuthCookie, signInUrl } from '../src/lib/sync/status'

describe('sign-in cookie check', () => {
  const url = 'https://hmvxrfhmjyzmqrkxyphv.supabase.co'
  it('looks for the project auth cookie, chunked or not', () => {
    expect(authCookieName(url)).toBe('sb-hmvxrfhmjyzmqrkxyphv-auth-token')
    expect(hasAuthCookie('', url)).toBe(false)
    expect(hasAuthCookie('_ga=1; other=2', url)).toBe(false)
    expect(hasAuthCookie('a=1; sb-hmvxrfhmjyzmqrkxyphv-auth-token=base64-xyz', url)).toBe(true)
    expect(hasAuthCookie('sb-hmvxrfhmjyzmqrkxyphv-auth-token.0=base64-xy; sb-hmvxrfhmjyzmqrkxyphv-auth-token.1=z', url)).toBe(true)
    expect(hasAuthCookie('sb-hmvxrfhmjyzmqrkxyphv-auth-token=', url)).toBe(false)
    expect(hasAuthCookie('sb-otherproject-auth-token=x', url)).toBe(false)
  })
  it('builds the sign-in link back to this page', () => {
    expect(signInUrl('https://remember.praneeth-rdy.com/settings')).toBe('https://auth.praneeth-rdy.com/?return=https%3A%2F%2Fremember.praneeth-rdy.com%2Fsettings')
  })
})
