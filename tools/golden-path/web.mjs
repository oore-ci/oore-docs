// Does in a browser what the pages tell the reader to do in the web app. It
// finds each control by the label that the page names.
//
//   node web.mjs <step> [arguments]
import { createRequire } from 'node:module'

// Not a dependency of the site: the check installs it, see mac.sh.
const { chromium } = createRequire(import.meta.url)('playwright')

const site = process.env.OORE_WEB_URL ?? 'http://localhost:4173'
const [step, ...args] = process.argv.slice(2)

const context = await chromium.launchPersistentContext(
  process.env.GOLDEN_PATH_PROFILE ?? '/tmp/golden-path-browser',
  { viewport: { width: 1300, height: 900 }, args: ['--no-proxy-server'] },
)
const page = context.pages()[0] ?? (await context.newPage())
page.setDefaultTimeout(Number(process.env.GOLDEN_PATH_TIMEOUT ?? 20_000))
const sheet = page.getByRole('dialog')

async function openApp(app, tab) {
  await page.goto(`${site}/apps`)
  await page.getByRole('main').getByRole('link', { name: app }).first().click()
  await page
    .getByRole('main')
    .getByRole('link', { name: tab })
    .or(page.getByRole('tab', { name: tab }))
    .first()
    .click()
}
async function choose(label, option) {
  await sheet.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

const steps = {
  // start/first-run: "select Choose next to Only me, on this computer"
  async setup(link) {
    await page.goto(link)
    await page.getByText('Only me, on this computer').waitFor()
    await page.getByRole('button', { name: 'Choose' }).first().click()
    await page.getByRole('heading', { name: 'Home' }).waitFor()
  },
  // start/docker: "a link, where you approve the code it shows"
  async approve(link) {
    await page.goto(link)
    const approve = page.getByRole('button', { name: 'Approve' })
    await approve.waitFor()
    // Only reading and building are ticked at first.
    for (const name of ['Read admin data', 'Manage settings'])
      await page.getByRole('checkbox', { name, exact: true }).first().check()
    await approve.click()
    await approve.waitFor({ state: 'hidden' })
  },
  // start/android/first-build, step 1 and "Without an .oore.yaml"
  async 'first-build'(folder) {
    await page.goto(`${site}/apps`)
    await page.getByRole('link', { name: 'Add app' }).first().click()
    await sheet.getByLabel('Folder on this Mac').fill(folder)
    await sheet.getByRole('button', { name: 'Add', exact: true }).click()
    await sheet.getByText('Add a pipeline').waitFor()
    await choose('Builds', 'Android test app')
    await sheet.getByRole('button', { name: 'Add and run build' }).click()
    await page.waitForURL(/\/builds\//)
  },
  // start/ios/first-build, step 2
  async 'ios-build'(app) {
    await openApp(app, /^Builds/)
    await page.getByRole('button', { name: 'Add pipeline' }).click()
    await choose('Builds', 'iOS app, unsigned')
    await sheet.getByRole('textbox', { name: 'Name' }).fill('iOS')
    await sheet.getByRole('button', { name: 'Add and run build' }).click()
    await page.waitForURL(/\/builds\//)
  },
  // start/android/release, step 2
  async keystore(app, file, password) {
    await openApp(app, 'Settings')
    await page.getByRole('button', { name: 'Add signing' }).click()
    await choose('Type', 'Android keystore')
    await sheet.locator('input[type=file]').setInputFiles(file)
    await sheet.getByLabel('Keystore password').fill(password)
    await sheet.getByLabel('Key alias').fill('upload')
    await sheet.getByRole('textbox', { name: 'Name' }).fill('upload-key')
    await sheet.getByRole('button', { name: 'Save' }).click()
    await page
      .getByRole('main')
      .getByText('upload-key', { exact: true })
      .waitFor()
  },
  // start/android/release, step 3 and 4
  async 'release-build'(app) {
    await openApp(app, /^Builds/)
    await page.getByRole('button', { name: 'Add pipeline' }).click()
    await choose('Builds', 'Another file')
    await sheet
      .getByRole('textbox', { name: 'File' })
      .fill('.oore/release-android.yaml')
    await sheet.getByRole('textbox', { name: 'Name' }).fill('Release Android')
    await sheet.getByRole('button', { name: 'Add', exact: true }).click()
    await page.waitForURL(/\/pipelines\//)
    await page.getByRole('button', { name: 'Run build' }).first().click()
    await sheet.getByRole('button', { name: 'Run build' }).click()
    await page.waitForURL(/\/builds\//)
  },
  // operate/runners/linux, step 2
  async 'runner-join'(system) {
    await page.goto(`${site}/settings/runners`)
    await page.getByRole('link', { name: 'Add runner' }).click()
    await page.getByRole('tab', { name: system }).click()
    const command = page.getByText(/oore runner join http/).first()
    console.log(await command.innerText())
  },
  // operate/maintain/upgrade: "opens Settings > Updates and selects Update Oore"
  async update() {
    page.setDefaultTimeout(15 * 60_000)
    await page.goto(`${site}/settings/updates`)
    const start = page.getByRole('button', { name: 'Update Oore' })
    await start.click()
    // It says so, and reloads into the new version.
    await page.getByText('Up to date').first().waitFor()
    console.log(await page.getByRole('main').innerText())
  },
  async 'runners-online'(count) {
    await page.goto(`${site}/settings/runners`)
    await page.getByText(`${count} of ${count} online`).waitFor()
  },
}

try {
  await steps[step](...args)
  console.log(`web: ${step} done`)
} catch (error) {
  console.error(await page.locator('body').innerText())
  await page.screenshot({ path: `/tmp/golden-path-${step}.png` })
  throw error
} finally {
  await context.close()
}
