const { _electron } = require('playwright-core')

async function main() {
  const exe = 'release/win-unpacked/PKMUN.exe'
  console.log('launching:', exe)
  try {
    const app = await _electron.launch({
      executablePath: exe,
      timeout: 40000,
      args: ['.'],
    })
    console.log('launched OK')
    const win = await app.firstWindow({ timeout: 25000 })
    console.log('window title:', await win.title())
    console.log('url:', win.url())
    await win.waitForTimeout(4000)
    await win.screenshot({ path: 'E:/会议软件设计/新版本/二合一/.verify/electron-app.png' })
    console.log('screenshot saved')
    await app.close()
  } catch (e) {
    console.log('LAUNCH FAILED:')
    console.log(String(e).slice(0, 2000))
  }
}
main().then(() => console.log('DONE')).catch((e) => console.log('ERR ' + String(e).slice(0, 600)))
