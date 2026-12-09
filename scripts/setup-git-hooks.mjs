// Points git at the shared hooks in .githooks/ (run automatically after
// `npm install`). Does nothing where there is no git checkout, e.g. on Vercel.
import { execSync } from 'node:child_process'

try {
  execSync('git rev-parse --git-dir', { stdio: 'ignore' })
  execSync('git config core.hooksPath .githooks', { stdio: 'ignore' })
} catch {
  // not a git checkout, or git is not installed: nothing to set up
}
