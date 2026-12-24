import { coreRules } from '@/core/rules'
import { memoryStore } from '@/core/memoryStore'
import { buildSeed } from '@/core/seed'

coreRules('browser store', async (now) => memoryStore(buildSeed(now)))
