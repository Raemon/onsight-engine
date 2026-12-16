// CI uses the system Chrome installation. The engine itself needs no npm packages.
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try {
  const page = await browser.newPage({viewport:{width:1280,height:800}})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if (m.type()==='error') errors.push(m.text())})
  const button = name=>page.getByRole('button',{name,exact:true})
  const check = async text=>page.getByText(text,{exact:true}).waitFor({state:'visible'})
  const url = process.argv[2] ?? 'http://127.0.0.1:4147/'
  assert.ok((await page.goto(url)).ok())
  await check('No geometry loaded')
  await check('Arm length')
  await page.locator('canvas[data-engine]').waitFor()
  await button('Walk').click()
  await button('Run').click()
  await page.getByRole('switch',{name:'Show joints'}).check()
  await button('Pause').click()
  await check('Paused')
  await button('Resume').click()
  await button('Paste JSON').click()
  const input = page.getByRole('textbox',{name:'Geometry JSON'})
  await input.fill('{}')
  await button('Validate & load').click()
  await page.getByRole('alert').waitFor()
  const spawn = {x:0,y:0,z:0}
  const contact = {min:[-.5,-.1,-.5],max:[.5,0,.5],faces:4}
  await input.fill(JSON.stringify({spawn,boxes:[contact]}))
  await button('Validate & load').click()
  await check('Geometry preview')
  await page.getByRole('switch',{name:'Highlight grips'}).uncheck()
  await button('Unload').click()
  await button('Paste JSON').click()
  await input.fill(JSON.stringify({spawn,boxes:[],killY:-1}))
  await button('Validate & load').click()
  await check('Geometry preview')
  await button('Play').click()
  await check('Attempt ended')
  await button('Restart').click()
  await button('Unload').click()
  await check('No geometry loaded')
  for (const width of [390,1280]) {
    await page.setViewportSize({width,height:800})
    const canvas = await page.locator('canvas').boundingBox()
    assert.ok(canvas.width>0 && canvas.height>0 && canvas.width<=width)
    assert.ok(await page.locator('body').evaluate(el=>el.scrollWidth<=window.innerWidth))
  }
  assert.deepEqual(errors,[])
  console.log('Inspector passed at '+url)
} finally {
  await browser.close()
}
