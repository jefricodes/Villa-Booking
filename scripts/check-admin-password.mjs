
import { spawnSync } from 'node:child_process'
import { stdin, stdout } from 'node:process'
import { webcrypto, timingSafeEqual } from 'node:crypto'

const EMAIL = 'admin@gmail.com'
const DATABASE = 'villa-booking-dev'

function getDatabaseAdmin(target) {
  const result = spawnSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      DATABASE,
      `--${target}`,
      '--json',
      '--command',
      `SELECT password_hash, password_salt, password_iterations
       FROM admin_users
       WHERE email = '${EMAIL}';`,
    ],
    { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 },
  )

  if (result.status !== 0) {
    throw new Error(`Gagal membaca D1 ${target}: ${result.stderr}`)
  }

  const output = JSON.parse(result.stdout)
  const admin = output[0]?.results?.[0]

  if (!admin) {
    throw new Error(`Admin tidak ditemukan di D1 ${target}`)
  }

  return admin
}

function readPasswordHidden() {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY) {
      reject(new Error('Jalankan skrip dari terminal interaktif.'))
      return
    }

    stdout.write('Masukkan password admin (tidak akan terlihat): ')

    let password = ''

    stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf8')

    function cleanup() {
      stdin.setRawMode(false)
      stdin.pause()
      stdin.removeListener('data', onData)
    }

    function onData(char) {
      if (char === '\u0003') {
        cleanup()
        stdout.write('\n')
        reject(new Error('Pemeriksaan dibatalkan.'))
        return
      }

      if (char === '\r' || char === '\n') {
        cleanup()
        stdout.write('\n')
        resolve(password)
        return
      }

      if (char === '\u007f' || char === '\b') {
        password = password.slice(0, -1)
        return
      }

      password += char
    }

    stdin.on('data', onData)
  })
}

async function verifyPassword(password, admin) {
  const key = await webcrypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )

  const derived = await webcrypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: Buffer.from(admin.password_salt, 'base64'),
      iterations: admin.password_iterations,
      hash: 'SHA-256',
    },
    key,
    256,
  )

  const actual = Buffer.from(derived)
  const expected = Buffer.from(admin.password_hash, 'base64')

  return actual.length === expected.length &&
    timingSafeEqual(actual, expected)
}

async function main() {
  console.log('Membaca data admin dari D1 Local...')
  const local = getDatabaseAdmin('local')

  console.log('Membaca data admin dari D1 Remote...')
  const remote = getDatabaseAdmin('remote')

  const password = await readPasswordHidden()

  const localMatches = await verifyPassword(password, local)
  const remoteMatches = await verifyPassword(password, remote)

  console.log('\n=== HASIL PEMERIKSAAN ===')
  console.log('Password cocok dengan Local :', localMatches)
  console.log('Password cocok dengan Remote:', remoteMatches)
  console.log(
    'Hash Local dan Remote identik:',
    local.password_hash === remote.password_hash &&
      local.password_salt === remote.password_salt,
  )
}

main().catch((error) => {
  console.error('\nPemeriksaan gagal:', error.message)
  process.exitCode = 1
})
