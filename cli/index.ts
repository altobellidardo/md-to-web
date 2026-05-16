#!/usr/bin/env bun
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import * as p from '@clack/prompts'
import { edenFetch } from '@elysiajs/eden'
import { Command } from 'commander'
import pc from 'picocolors'
import type { App } from '../src/app/api/[[...slug]]/route'

// --- Configuration & Constants ---
const CONFIG_DIR = join(homedir(), '.config', 'md-to-web')
const CONFIG_FILE = join(CONFIG_DIR, 'config.json')
const DEFAULT_API_URL = 'http://localhost:3000' // Base URL without /api prefix

// Design Palette (Approximating Terracotta/Clay from DESIGN.md using standard colors)
const THEME = {
  primary: (text: string) => pc.magenta(text),
  secondary: (text: string) => pc.yellow(text),
  dim: (text: string) => pc.dim(text),
  error: (text: string) => pc.red(text)
}

interface Config {
  sessionToken?: string
  apiUrl: string
}

function getOrCreateConfig(): Config {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true })
  }

  let currentConfig: Config
  if (existsSync(CONFIG_FILE)) {
    currentConfig = JSON.parse(readFileSync(CONFIG_FILE, 'utf-8'))

    // AUTO-FIX: If the saved apiUrl ends with /api, it causes double /api/api calls.
    if (currentConfig.apiUrl.endsWith('/api')) {
      currentConfig.apiUrl = currentConfig.apiUrl.replace(/\/api$/, '')
      writeFileSync(CONFIG_FILE, JSON.stringify(currentConfig, null, 2))
      chmodSync(CONFIG_FILE, 0o600)
    }
  } else {
    currentConfig = {
      apiUrl: DEFAULT_API_URL
    }
    writeFileSync(CONFIG_FILE, JSON.stringify(currentConfig, null, 2))
    chmodSync(CONFIG_FILE, 0o600)
  }

  return currentConfig
}

const config = getOrCreateConfig()

// Create edenFetch with session token if available
const fetchApi = edenFetch<App>(config.apiUrl, {
  fetcher: async (url, options) => {
    const headers = new Headers(options?.headers)
    if (config.sessionToken) {
      headers.set('Cookie', `better-auth.session_token=${config.sessionToken}`)
    }
    return fetch(url, { ...options, headers })
  }
})

// --- CLI Logic ---
const program = new Command()

program
  .name('md-to-web')
  .description('Deploy markdown files directly to the web from your terminal.')
  .version('0.1.0')

program
  .command('deploy')
  .description('Deploy a markdown file')
  .argument('<file>', 'Path to the markdown file')
  .option('-t, --title <title>', 'Optional title for the narrative')
  .action(async (file, options) => {
    p.intro(THEME.primary(' Md to Web: Deployment '))

    let title = options.title

    // Interactive prompt if title not provided via flag
    if (!title) {
      const response = await p.text({
        message:
          'Enter an optional title for your narrative (press enter to skip)',
        placeholder: 'Untitled Narrative',
        validate: (v) =>
          v && v.length > 100 ? 'Title too long (max 100 chars)' : undefined
      })

      if (p.isCancel(response)) process.exit(0)
      title = response
    }

    const s = p.spinner()
    s.start(THEME.dim(`Reading ${file}...`))

    try {
      if (!existsSync(file)) {
        s.stop(THEME.error('File not found'))
        p.outro(THEME.error(`The file ${file} does not exist.`))
        process.exit(1)
      }

      const content = readFileSync(file, 'utf-8')
      s.message(THEME.dim('Uploading to hyperspace...'))

      const { data, error } = await fetchApi('/api/posts', {
        method: 'POST',
        body: {
          content,
          title: title?.trim() || undefined
        },
        headers: {}
      })

      if (error) throw error

      s.stop(THEME.primary('Deployment successful!'))

      const post = data as { id: string }

      if (!post?.id) {
        throw new Error(
          `Invalid response structure: Missing post ID. Received: ${JSON.stringify(data)}`
        )
      }

      p.note(
        `${THEME.dim('URL:')} ${pc.underline(pc.cyan(`http://localhost:3000/post/${post.id}`))}\n` +
          `${THEME.dim('ID:')}  ${post.id}`,
        'Live Now'
      )

      p.outro(THEME.secondary('Thanks for using Md to Web!'))
    } catch (err: any) {
      s.stop(THEME.error('Failed to deploy'))
      p.log.error(err.message || 'Unknown error occurred')
      p.outro(THEME.error('Deployment aborted.'))
      process.exit(1)
    }
  })

program
  .command('list')
  .description('List your deployments')
  .action(async () => {
    p.intro(THEME.primary(' Md to Web: Your Deployments '))
    const s = p.spinner()
    s.start(THEME.dim('Fetching deployments...'))

    try {
      const { data, error } = await fetchApi('/api/posts', {
        method: 'GET',
        body: {},
        headers: {}
      })

      if (error) throw error

      s.stop(THEME.primary('Deployments retrieved'))

      const posts = data as any[]
      if (posts.length === 0) {
        p.log.warn("You haven't deployed anything yet.")
      } else {
        const table = posts.map((post: any) => ({
          id: post.id,
          date: new Date(post.createdAt).toLocaleDateString(),
          url: `http://localhost:3000/post/${post.id}`
        }))

        console.table(table)
      }

      p.outro(THEME.secondary('Md to Web CLI'))
    } catch (err: any) {
      s.stop(THEME.error('Failed to list'))
      p.log.error(err.message || 'Unknown error occurred')
      process.exit(1)
    }
  })

program
  .command('delete')
  .description('Delete a deployment')
  .argument('<id>', 'The ID of the deployment to delete')
  .action(async (id) => {
    const confirmed = await p.confirm({
      message: `Are you sure you want to delete post ${id}?`
    })

    if (p.isCancel(confirmed) || !confirmed) {
      p.outro('Deletion cancelled.')
      process.exit(0)
    }

    const s = p.spinner()
    s.start(THEME.dim('Deleting...'))

    try {
      const { error } = await fetchApi('/api/posts/:id', {
        method: 'DELETE',
        body: {},
        headers: {},
        params: { id }
      })

      if (error) throw error

      s.stop(THEME.primary('Post deleted successfully.'))
      p.outro(THEME.secondary('Cleanup complete.'))
    } catch (err: any) {
      s.stop(THEME.error('Failed to delete'))
      p.log.error(err.message || 'Unknown error occurred')
      process.exit(1)
    }
  })

program
  .command('register')
  .description('Create a new account')
  .action(async () => {
    p.intro(THEME.primary(' Md to Web: Registration '))

    const name = await p.text({ message: "What's your name?" })
    if (p.isCancel(name)) process.exit(0)

    const email = await p.text({
      message: "What's your email?",
      validate: (v) => (v?.includes('@') ? undefined : 'Invalid email')
    })
    if (p.isCancel(email)) process.exit(0)

    const password = await p.password({
      message: 'Choose a strong password',
      validate: (v) => (v && v.length < 8 ? 'Password too short' : undefined)
    })
    if (p.isCancel(password)) process.exit(0)

    const s = p.spinner()
    s.start(THEME.dim('Creating account...'))

    try {
      // Better Auth signup endpoint
      const response = await fetch(`${config.apiUrl}/api/auth/sign-up/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.message || 'Registration failed')
      }

      s.stop(THEME.primary('Account created successfully!'))
      p.log.info("You can now log in with 'md-to-web login'")
      p.outro(THEME.secondary('Welcome aboard!'))
    } catch (err: any) {
      s.stop(THEME.error('Registration failed'))
      p.log.error(err.message || 'Unknown error occurred')
      process.exit(1)
    }
  })

program
  .command('login')
  .description('Login to your account via web')
  .action(async () => {
    p.intro(THEME.primary(' Md to Web: Web Authentication '))

    const s = p.spinner()
    s.start(THEME.dim('Initializing device flow...'))

    try {
      // 1. Init device flow
      const { data, error } = await fetchApi('/api/cli-auth/init', {
        method: 'POST',
        body: {},
        headers: {}
      })
      if (error) throw error

      const { code } = data as { code: string }
      const authUrl = `${config.apiUrl}/auth/cli?code=${code}`

      s.stop(THEME.primary('Authentication request created'))

      p.note(
        `${THEME.dim('Code:')} ${pc.bold(pc.cyan(code))}\n` +
          `${THEME.dim('URL: ')} ${pc.underline(authUrl)}`,
        'Action Required'
      )

      // 2. Open browser
      p.log.info('Opening your default browser for authorization...')
      try {
        const platform = process.platform
        const cmd =
          platform === 'win32'
            ? 'start'
            : platform === 'darwin'
              ? 'open'
              : 'xdg-open'
        require('node:child_process').exec(`${cmd} ${authUrl}`)
      } catch (_e) {
        p.log.warn(
          'Could not open browser automatically. Please click the link above.'
        )
      }

      // 3. Polling
      const pollSpinner = p.spinner()
      pollSpinner.start(THEME.dim('Awaiting authorization from web...'))

      return new Promise((_resolve) => {
        const timeout = setTimeout(
          () => {
            clearInterval(interval)
            pollSpinner.stop(THEME.error('Authentication timed out'))
            p.outro(THEME.error("Please try running 'login' again."))
            process.exit(1)
          },
          5 * 60 * 1000
        )

        const interval = setInterval(async () => {
          try {
            const { data: pollData, error: pollError } = await fetchApi(
              '/api/cli-auth/poll',
              {
                method: 'GET',
                body: {},
                headers: {},
                query: { code }
              }
            )

            if (pollError) {
              clearInterval(interval)
              clearTimeout(timeout)
              pollSpinner.stop(THEME.error('Authentication expired or invalid'))
              p.log.error(pollError.message || 'Session timeout')
              process.exit(1)
            }

            const res = pollData as { status: string; token?: string }

            if (res.status === 'authorized' && res.token) {
              clearInterval(interval)
              clearTimeout(timeout)

              // Save token
              config.sessionToken = res.token
              writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2))
              chmodSync(CONFIG_FILE, 0o600)

              pollSpinner.stop(THEME.primary('Login successful!'))
              p.outro(THEME.secondary('Terminal uplink established.'))
              process.exit(0)
            }
          } catch (_e) {
            // Silently continue polling on connection errors
          }
        }, 2000)
      })
    } catch (err: any) {
      s.stop(THEME.error('Failed to initialize login'))
      p.log.error(err.message || 'Unknown error occurred')
      process.exit(1)
    }
  })

program
  .command('logout')
  .description('Logout from your account')
  .action(async () => {
    delete config.sessionToken
    writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2))
    p.log.info('Logged out successfully.')
    p.outro(THEME.secondary('Goodbye!'))
  })

program
  .command('status')
  .description('Check server status')
  .action(async () => {
    const s = p.spinner()
    s.start(THEME.dim('Pinging uplink...'))

    try {
      const { data, error } = await fetchApi('/api/status', {
        method: 'GET',
        body: {},
        headers: {}
      })
      if (error) throw error

      s.stop(THEME.primary('Uplink Operational'))
      const res = data as { version: string; status: string }
      p.log.info(`${THEME.dim('Version:')} ${res.version}`)
      p.log.info(`${THEME.dim('Status:')}  ${res.status}`)
    } catch (err: any) {
      s.stop(THEME.error('Uplink Offline'))
      p.log.error(err.message || 'Could not reach the server.')
      if (err.cause) console.error(err.cause)
    }
  })

program.parse()
