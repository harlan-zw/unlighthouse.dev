import { useKV } from 'nitro/kv'

export function appStorage() {
  if (import.meta.prerender)
    return useKV('fs')
  return useKV('kv')
}
