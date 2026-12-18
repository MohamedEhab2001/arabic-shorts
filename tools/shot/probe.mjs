import {chromium} from 'playwright'
const gl=process.argv[2]==='advanced'
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,
  args:gl?['--enable-unsafe-swiftshader']:['--disable-gpu']
})
try {
  const page=await browser.newPage()
  const ok=await page.evaluate(gl=>!!document.createElement('canvas').getContext(gl?'webgl2':'2d'),gl)
  if (!ok) throw Error('No usable canvas context')
  console.log(browser.version())
} finally { await browser.close() }
