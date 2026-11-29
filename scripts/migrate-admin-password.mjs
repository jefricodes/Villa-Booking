
import { spawnSync } from 'node:child_process'
import { stdin, stdout } from 'node:process'
import { webcrypto, timingSafeEqual } from 'node:crypto'
import { createInterface } from 'node:readline/promises'

const DATABASE = 'villa-booking-dev'
const EMAIL = 'admin@gmail.com'
const NEW_ITERATIONS = 100_000
const HASH_LENGTH = 256

function getRemoteAdmin() {
  const result = spawnSync('npx', [
    'wrangler', 'd1', 'execute', DATABASE,
    '--remote', '--json',
    '--command',
    `SELECT id, email, password_hash, password_salt, password_iterations
     FROM admin_users WHERE email = '${EMAIL}';`,
  ], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 })

  if (result.status !== 0) {
    throw new Error(result.stderr)
  }

  const output = JSON.parse(result.stdout)
  const admin = output[0]?.results?.[0]

  if (!admin) throw new Error('Admin tidak ditemukan.')

  return admin
}

function readPasswordHidden() {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY) {
      reject(new Error('Jalankan dari terminal interaktif.'))
      return
    }

    stdout.write('Masukkan password admin (tersembunyi): ')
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
        reject(new Error('Dibatalkan.'))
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

async function derive(password, salt, iterations) {
  const key = await webcrypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )

  const bits = await webcrypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt: new Uint8Array(salt).buffer,
    iterations,
    hash: 'SHA-256',
  }, key, HASH_LENGTH)

  return Buffer.from(bits)
}

async function main() {
  console.log('Membaca akun admin D1 Remote...')

  const admin = getRemoteAdmin()

  if (admin.password_iterations !== 310000) {
    throw new Error(
      `Iterasi saat ini ${admin.password_iterations}, bukan 310000. Migrasi dibatalkan.`,
    )
  }

  const password = await readPasswordHidden()

  const oldHash = Buffer.from(admin.password_hash, 'base64')
  const oldSalt = Buffer.from(admin.password_salt, 'base64')
  const verified = await derive(
    password,
    oldSalt,
    admin.password_iterations,
  )

  if (
    verified.length !== oldHash.length ||
    !timingSafeEqual(verified, oldHash)
  ) {
    throw new Error('Password tidak cocok. Database tidak diubah.')
  }

  console.log('Password lama berhasil diverifikasi.')

  const salt = webcrypto.getRandomValues(new Uint8Array(16))
  const newHash = await derive(password, salt, NEW_ITERATIONS)

  const newHashBase64 = newHash.toString('base64')
  const newSaltBase64 = Buffer.from(salt).toString('base64')

  const rl = createInterface({ input: stdin, output: stdout })
  const answer = await rl.question(
    'Ketik MIGRASI untuk memperbarui hash D1 Remote: ',
  )
  rl.close()

  if (answer !== 'MIGRASI') {
    throw new Error('Migrasi dibatalkan. Database tidak diubah.')
  }

  const sql = `
    UPDATE admin_users
    SET password_hash = '${newHashBase64}',
        password_salt = '${newSaltBase64}',
        password_iterations = ${NEW_ITERATIONS},
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ${Number(admin.id)}
      AND password_hash = '${admin.password_hash}'
      AND password_salt = '${admin.password_salt}'
      AND password_iterations = 310000;
  `

  const result = spawnSync('npx', [
    'wrangler', 'd1', 'execute', DATABASE,
    '--remote', '--command', sql,
  ], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 })

  if (result.status !== 0) {
    throw new Error(result.stderr)
  }

  const updated = getRemoteAdmin()

  if (
    updated.password_iterations !== NEW_ITERATIONS ||
    updated.password_hash !== newHashBase64 ||
    updated.password_salt !== newSaltBase64
  ) {
    throw new Error('Verifikasi hasil migrasi gagal.')
  }

  console.log('\nMigrasi hash berhasil diverifikasi.')
  console.log('Password tetap sama.')
  console.log('Iterasi baru:', updated.password_iterations)
}

main().catch((error) => {
  console.error('\nGAGAL:', error.message)
  process.exitCode = 1
})
