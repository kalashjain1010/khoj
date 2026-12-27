import { spawn } from 'node:child_process'

const kids = [
  spawn('npx', ['vite'], { stdio: 'inherit' }),
  spawn('node', ['--experimental-strip-types', '--watch', 'server/index.ts'], {
    stdio: 'inherit',
    env: { ...process.env, KHOJ_DEV: '1' },
  }),
]

function shutdown() {
  for (const kid of kids) kid.kill('SIGTERM')
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
