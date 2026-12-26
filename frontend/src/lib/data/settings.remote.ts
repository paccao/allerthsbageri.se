import { prerender } from '$app/server'

export const getSettings = prerender(
  async () => (await import('#content/settings.json', { with: { type: 'json' } })).default,
)
