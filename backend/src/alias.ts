/** Lets Node read the shared core of the frontend: "@/x" is frontend/src/x, and imports there have no extension */
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = new URL('../../frontend/src/', import.meta.url).href

registerHooks({
  resolve(specifier, context, next) {
    const base = specifier.startsWith('@/') ? root + specifier.slice(2) : /^\.\.?\//.test(specifier) && context.parentURL ? new URL(specifier, context.parentURL).href : undefined
    if (base && !/\.(ts|js|json|mjs|cjs)$/.test(base)) {
      const hit = ['.ts', '/index.ts'].map((end) => base + end).find((url) => url.startsWith('file:') && existsSync(fileURLToPath(url)))
      if (hit) return next(hit, context)
    }
    return next(base && specifier.startsWith('@/') ? base : specifier, context)
  },
})
