/**
 * Gives a person a temporary password and prints it once; the portal asks for a new one at the first sign-in.
 *   npm run password -- person@jihc.kz
 *   npm run password -- person@jihc.kz --admin "Фамилия Имя"   makes the first administrator
 */
import { randomBytes, randomUUID } from 'node:crypto'
import { dataKey } from './config.ts'
import { openDatabase } from './database.ts'
import { setPassword } from './auth.ts'
import { pgStore } from './pgStore.ts'

const [email = '', flag, name = ''] = process.argv.slice(2)
const db = await openDatabase()
try {
  const password = randomBytes(9).toString('base64url')
  await db.transaction(async (sql) => {
    const store = pgStore(sql, dataKey())
    let [user] = await store.list('users', { email: email.toLowerCase() })
    if (!user && flag === '--admin' && /^\S+@\S+$/.test(email) && name.includes(' ')) {
      const [lastName, ...first] = name.split(' ')
      user = await store.insert('users', { id: randomUUID(), role: 'admin', lastName, firstName: first.join(' '), email: email.toLowerCase(), status: 'active', permissions: [] })
    }
    if (!user) throw new Error('No such person')
    await setPassword(sql, user.id, password, { temporary: true })
  })
  console.log(`New password for ${email}: ${password}`)
} catch (e) {
  console.error((e as Error).message)
  process.exitCode = 1
}
await db.close()
