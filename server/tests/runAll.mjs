import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const testsDir = dirname(fileURLToPath(import.meta.url))
const testFiles = readdirSync(testsDir)
  .filter((f) => f.endsWith('.test.mjs'))
  .sort()

let failed = 0

for (const file of testFiles) {
  const fullPath = join(testsDir, file)
  console.log(`\n=== Running ${file} ===`)
  const result = spawnSync(process.execPath, ['--test', fullPath], {
    stdio: 'inherit',
  })
  if (result.status !== 0) {
    failed++
  }
}

console.log(`\nTotal suites: ${testFiles.length}, Failed suites: ${failed}`)
process.exit(failed > 0 ? 1 : 0)
