// 로컬 API 대역을 사용해 빌드된 운동 화면의 등록·수정·삭제와 화면 크기별 배치를 검증한다.
const path = require('node:path')
const http = require('node:http')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { chromium } = require(path.resolve(process.argv[2]))
const start = 'http://127.0.0.1:19228'
const api = 'http://127.0.0.1:19227'
const rows = { sessions: [], inbody: [] }
const catalog = [
  { uuid:'a', category:'chest', category_name:'가슴', name:'푸시업', kind:'STRENGTH', icon_key:'push-up', weight_type:'BODY' },
  { uuid:'b', category:'legs', category_name:'하체', name:'레그 프레스', kind:'STRENGTH', icon_key:'leg-press', weight_type:'TOTAL' },
  { uuid:'c', category:'cardio', category_name:'유산소', name:'걷기', kind:'CARDIO', icon_key:'walk', weight_type:null }
]
let keyStatus = {}
let issued = 0
let catalogError = false
let fail = false
const service = http.createServer(async (req,res) => {
  res.setHeader('Access-Control-Allow-Origin', start)
  res.setHeader('Access-Control-Allow-Headers', 'authorization,content-type')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
  res.setHeader('Content-Type','application/json')
  if (req.method === 'OPTIONS') return res.end()
  const url = new URL(req.url,api)
  const [, , , , kind, id] = url.pathname.split('/')
  let data = {}
  if (kind === 'api-key') {
    if (req.method === 'POST') {
      assert.equal(url.searchParams.get('previous'),keyStatus.uuid ?? null)
      keyStatus = {uuid:String(++issued),issued_at:new Date().toISOString()}
      data = {status:keyStatus,token:'fixture-'+issued}
    } else if (req.method === 'DELETE') {
      assert.equal(url.searchParams.get('uuid'),keyStatus.uuid)
      keyStatus = {}
    } else data = keyStatus
  }
  if (kind === 'catalog') {
    if (catalogError) { res.writeHead(503); return res.end(JSON.stringify({success:false})) }
    data = catalog
  }
  if (url.pathname.endsWith('/accounts/me')) data = { login_id:'tester', role:'USER' }
  if (url.pathname.endsWith('/profiles/me')) data = { nickname:'테스트' }
  if (url.pathname.endsWith('/navigation-favorites')) data = { favorite_menus:['/workouts'] }
  if (kind === 'stats') {
    const totals = { days:1, sessions:1, sets:3, reps:36, volume_kg:1800, cardio_seconds:0, excluded_count:0 }
    data = { totals, series:[{ date:url.searchParams.get('to'), totals }] }
  }
  if (rows[kind]) {
    if (req.method === 'GET') data = { content:rows[kind], total_pages:1 }
    else if (fail) {
      res.writeHead(409)
      return res.end(JSON.stringify({ success:false, message:'저장 충돌' }))
    } else {
      if (id) rows[kind] = rows[kind].filter(item => item.uuid !== id)
      if (req.method !== 'DELETE') {
        let body = ''
        for await (const chunk of req) body += chunk
        data = { ...JSON.parse(body), updated_at:new Date().toISOString() }
        rows[kind].push(data)
      }
    }
  }
  res.end(JSON.stringify({success:true,data}))
})

;(async () => {
  let browser, server
  try {
    await new Promise(resolve => service.listen(19227,'127.0.0.1',resolve))
    server = spawn(process.execPath, [path.join(__dirname,'../.output/server/index.mjs')], {
      windowsHide:true, env:{ ...process.env,NITRO_HOST:'127.0.0.1',NITRO_PORT:'19228',NUXT_PUBLIC_API_BASE:api }
    })
    for (let i=0; i<60; i++) {
      try { await fetch(start + '/login'); break } catch { await new Promise(resolve => setTimeout(resolve,100)) }
    }
    browser = await chromium.launch({headless:true,channel:'chrome'})
    const context = await browser.newContext({timezoneId:'Asia/Seoul',hasTouch:true,viewport:{width:360,height:800}})
    await context.addCookies([{url:start,name:'gw-home-access-token',value:'fixture'}])
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror',err=>errors.push(err.message))
    const click = name => page.getByRole('button',{name,exact:true}).click()
    const fill = (name,value) => page.getByLabel(name,{exact:true}).fill(value)
    await page.goto(start+'/workouts')
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{
      writeText:async value=>{ window.copiedKey=value }
    }}))
    for(const width of [360,1280]){
      await page.setViewportSize({width,height:800})
      await click('GPT 연동')
      await click('API 키 발급')
      const secret = page.getByLabel('발급된 API 키')
      await secret.waitFor()
      assert.equal(await secret.inputValue(),'fixture-'+issued)
      assert(await page.getByRole('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth))
      await click('키 복사')
      await page.getByText('키를 복사했습니다.').waitFor()
      assert.equal(await page.evaluate(()=>window.copiedKey),'fixture-'+issued)
      await click('닫기')
      await page.getByRole('dialog').waitFor({state:'hidden'})
      await click('GPT 연동')
      await click('키 재발급')
      assert.equal(await secret.count(),0)
      await click('재발급 확인')
      await secret.waitFor()
      assert.equal(await secret.inputValue(),'fixture-'+issued)
      await click('닫기')
      await page.getByRole('dialog').waitFor({state:'hidden'})
      await click('GPT 연동')
      await click('키 폐기')
      await click('폐기 확인')
      await page.getByText('API 키 미발급').waitFor()
      await click('닫기')
      await page.getByRole('dialog').waitFor({state:'hidden'})
    }
    await page.setViewportSize({width:360,height:800})
    const picker = page.getByRole('button',{name:/그림으로 선택/})
    await fill('운동 종목','바벨 데드 리프트')
    await page.waitForFunction(()=>document.querySelector('.pick img[src$="/deadlift.webp"]')?.naturalWidth > 0)
    await fill('운동 종목','어시스트 풀업')
    await page.waitForFunction(()=>document.querySelector('.pick img[src$="/assisted-pull-up.webp"]')?.naturalWidth > 0)
    await fill('운동 종목','러닝')
    assert.equal(await picker.locator('img').count(),0)
    await fill('운동 종목','')
    await picker.click()
    await click('하체')
    assert.equal(await page.locator('.options button').count(),1)
    await fill('종목 검색','레그프레스')
    await click('레그 프레스')
    assert.equal(await page.getByLabel('운동 종목',{exact:true}).inputValue(),'레그 프레스')
    await page.waitForFunction(()=>document.querySelector('.pick img')?.naturalWidth > 0)
    await fill('횟수','12')
    await fill('세트','3')
    await fill('무게 (kg)','50')
    fail = true
    await click('운동 등록')
    await page.getByText('저장 충돌').waitFor()
    fail = false
    await click('운동 등록')
    await page.getByText('레그 프레스',{exact:true}).first().waitFor({state:'attached'})
    await page.locator('.detail').first().waitFor()
    assert.equal(rows.sessions[0].exercises[0].sets[0].set_count,3)
    assert.equal(rows.sessions[0].exercises[0].body_part,'하체')
    await page.waitForFunction(()=>document.querySelector('.exercise-heading img')?.naturalWidth > 0)
    assert(!rows.sessions[0].exercises[0].duration_seconds)
    await click('수정')
    await click('+ 한 줄 더')
    await page.getByLabel('무게 (kg)').last().fill('55')
    await click('수정 저장')
    await page.getByText(/55 kg/).waitFor()
    await click('인바디')
    await fill('체중 · kg','70.2')
    await click('인바디 등록')
    await page.getByText('70.2 kg').waitFor()
    for (const [width,height] of [[360,800],[390,844],[768,1024],[844,430],[1280,800],[1440,900]]) {
      await page.setViewportSize({width,height})
      for (const tab of ['일일 기록','인바디','차트']) {
        await click(tab)
        await page.locator(tab === '차트' ? '.bar' : '.detail').first().waitFor()
        if (tab === '일일 기록') {
          await picker.click()
          await page.locator('.options').waitFor()
          assert(await page.locator('.picker').evaluate(el=>el.scrollWidth<=el.clientWidth))
          await page.keyboard.press('Escape')
          await page.getByRole('dialog').waitFor({state:'detached'})
        }
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab+' '+width)
      }
      console.log('PASS',width,height)
    }
    await page.getByLabel('차트 지표').selectOption('exercise')
    await page.waitForFunction(()=>document.querySelector('article img[src$="leg-press.webp"]')?.naturalWidth > 0)
    await page.getByLabel('차트 지표').selectOption('body')
    await page.getByText('70.2 kg').last().waitFor()
    await page.getByText('표로 보기').click()
    await page.getByRole('cell',{name:'70.2 kg'}).waitFor()
    await click('일일 기록')
    await click('삭제')
    await click('삭제 확인')
    await page.getByText('등록한 기록이 없습니다.').waitFor()
    assert.equal(rows.sessions.length,0)
    await picker.click()
    await click('푸시업')
    assert(await page.getByLabel('무게 (kg)').isDisabled())
    await picker.click()
    await click('걷기')
    await page.getByLabel('운동 시간 (분)').waitFor()
    await page.getByText('기구 · 운동 부위').click()
    assert.equal(await page.getByLabel('주 운동 부위').inputValue(),'유산소')
    catalogError = true
    await page.reload()
    await page.getByText(/종목 그림을 불러오지/).waitFor()
    await fill('운동 종목','개인 운동')
    catalogError = false
    await click('다시 시도')
    await picker.waitFor()
    assert.equal(await page.getByLabel('운동 종목',{exact:true}).inputValue(),'개인 운동')
    assert.deepEqual(errors,[])
    console.log('PASS save retry, sets, edit, inbody, charts, delete')
  } finally {
    await browser?.close()
    server?.kill()
    service.close()
  }
})()
