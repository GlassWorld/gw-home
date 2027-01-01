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
let requests = []
let statsError = false
const benchmark = process.argv.includes('--benchmark')
const dateAt = offset => new Date(Date.UTC(2026,11,17 + offset)).toISOString().slice(0,10)
const fixture = offset => ({
  uuid:'session'+offset,date:dateAt(offset),exercises:[{name:'레그 프레스',kind:'STRENGTH',body_part:'하체',
    sets:Array.from({length:3},()=>({weight_type:'TOTAL',weight_kg:50,reps:12,set_count:1}))}]
})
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
  const from = url.searchParams.get('from'), to = url.searchParams.get('to')
  const inRange = row => row.date >= from && row.date <= to
  if (kind === 'stats') {
    const totals = { days:1, sessions:1, sets:3, reps:36, volume_kg:1800, cardio_seconds:0, excluded_count:0 }
    if (statsError) { res.writeHead(503); return res.end(JSON.stringify({success:false})) }
    if (!benchmark && rows.sessions.some(row=>inRange(row) && row.exercises.some(ex=>ex.sets.some(set=>set.weight_type==='BODY')))) totals.excluded_count=3
    const counts = new Map()
    for (const row of rows.sessions.filter(inRange)) counts.set(row.date,(counts.get(row.date)||0)+1)
    const series = [...counts].map(([date,sessions])=>({date,totals:{...totals,sessions}})).reverse()
    const running = {count:1,seconds:1521,distance_km:2.71,timed_seconds:1521,calories_kcal:210,distances:1,calories:1,
      average_speed_kmh:6.41,pace_seconds:561,heart_rates:[]}
    const emptyRun = {count:0,seconds:0,timed_seconds:0,distances:0,calories:0,heart_rates:[]}
    const legs = {name:'하체',sets:series.length*3,days:series.length,exercises:{'레그 프레스':series.length*3}}
    const unknown = {name:'미분류',sets:2,days:1,exercises:{'테스트 종목':2}}
    const parts = series.length===2 ? [legs,unknown] : series.length ? [legs] : []
    data = { totals:{...totals,days:series.length,sets:parts.reduce((sum,item)=>sum+item.sets,0)}, parts,
      running:series.length ? running : emptyRun,
      series:series.map((row,index)=>({...row,running:index===0 ? running : emptyRun,
        parts:[{...legs,sets:3,days:1},...(index===0 && parts.length===2 ? [unknown] : [])]})) }
  }
  if (rows[kind]) {
    if (req.method === 'GET') {
      const list = rows[kind].filter(inRange)
      const offset = (Number(url.searchParams.get('page'))-1)*100
      data = { content:list.slice(offset,offset+100), total_pages:Math.ceil(list.length/100) }
    }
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
  const result = JSON.stringify({success:true,data})
  if (from) requests.push({kind,from,to,bytes:Buffer.byteLength(result)})
  res.end(result)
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
    if (benchmark) {
      rows.sessions = Array.from({length:365},(_,index)=>fixture(-index))
      rows.inbody = rows.sessions.map(({date,uuid})=>({uuid,date,weight_kg:70,condition:'UNKNOWN'}))
      await page.goto(start+'/workouts?tab=charts&date='+dateAt(0))
      const ready = page.locator('.bar, [data-chart-ready]').first()
      await ready.waitFor()
      for (const days of [30,90,365]) {
        requests = []
        const begin = performance.now()
        await fill('시작일',dateAt(1-days))
        await page.getByText('기간 합계 · 운동 '+days+'일',{exact:true}).waitFor()
        await ready.waitFor()
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
        console.log(days, requests.length, requests.reduce((sum,item)=>sum+item.bytes,0), Math.round(performance.now()-begin))
      }
      assert.deepEqual(errors,[])
      return
    }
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
    await page.locator('.detail').getByText('70.2 kg').waitFor()
    for (const [width,height] of [[360,800],[390,844],[768,1024],[844,430],[1280,800],[1440,900]]) {
      await page.setViewportSize({width,height})
      for (const tab of ['일일 기록','인바디','차트']) {
        await click(tab)
        await page.locator(tab === '차트' ? '[data-chart-ready]' : '.detail').first().waitFor()
        if (tab === '일일 기록') {
          await picker.click()
          await page.locator('.options').waitFor()
          assert(await page.locator('.picker').evaluate(el=>el.scrollWidth<=el.clientWidth))
          await page.keyboard.press('Escape')
          await page.getByRole('dialog').waitFor({state:'detached'})
        }
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab+' '+width)
      }
      const chart = page.getByLabel('차트 지표')
      assert(await chart.evaluate(element=>element.clientWidth>=150))
      assert(await page.locator('.bars').evaluate(element=>element.scrollWidth<=element.clientWidth+1))
      console.log('PASS',width,height)
    }
    await page.getByLabel('차트 지표').selectOption('exercise')
    await page.waitForFunction(()=>document.querySelector('article img[src$="leg-press.webp"]')?.naturalWidth > 0)
    await page.getByLabel('차트 지표').selectOption('body')
    await page.getByRole('slider',{name:'체중 기록 선택'}).waitFor()
    await page.getByText('표로 보기').first().click()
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
    await fill('운동 종목','러닝')
    await fill('운동 시간 (분)','25')
    await fill('초','21')
    await fill('거리 (km)','2.71')
    await fill('열량 (kcal)','210')
    await fill('기기 속도 (km/h)','6.4')
    await fill('심박수 (bpm)','0')
    await click('운동 등록')
    await page.getByText(/25분 21초 · 2.71 km · 210 kcal · 기기 6.4 km\/h · 평균 6.41 km\/h · 9분 21초\/km/).waitFor()
    const run=rows.sessions[0].exercises[0]
    assert.equal(run.duration_seconds,1521)
    assert.equal(run.heart_rate_bpm,null)
    await click('수정')
    assert.equal(await page.getByLabel('초',{exact:true}).inputValue(),'21')
    await click('취소')
    await click('삭제')
    await click('삭제 확인')
    await page.getByText('등록한 기록이 없습니다.').waitFor()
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
    const newer=fixture(-1), older=fixture(-8)
    newer.exercises[0].sets=[8,10].map(reps=>({weight_type:'TOTAL',weight_kg:60,reps,set_count:1}))
    older.updated_at='2026-12-09T12:00:00Z'
    newer.next_memo='다음에는 11회'
    older.exercises[0].sets=[{weight_type:'TOTAL',weight_kg:60,reps:8,set_count:1}]
    const second={uuid:'second',date:newer.date,exercises:[
      {name:'걷기',kind:'CARDIO',duration_seconds:300,sets:[]},
      {name:'걷기',kind:'CARDIO',distance_km:2,sets:[]},
      {name:'푸시업',kind:'STRENGTH',sets:[{weight_type:'BODY',weight_kg:null,reps:14,set_count:3}]},
      {name:'레그 프레스',equipment:'기구 B',kind:'STRENGTH',sets:[{weight_type:'TOTAL',weight_kg:90,reps:6,set_count:1}]},
      {name:'풀업',kind:'STRENGTH',sets:[10,15].map(weight_kg=>({weight_type:'ASSIST',weight_kg,reps:8,set_count:1}))}
    ]}
    rows.sessions=[newer,second,older]
    rows.inbody=[
      {uuid:'after',date:dateAt(-1),condition:'AFTER',weight_kg:72,body_fat_percent:20},
      {uuid:'before',date:dateAt(-1),condition:'BEFORE',weight_kg:71.5,body_fat_percent:21.4,device_name:'기기 A'},
      {uuid:'weight',date:dateAt(-3),condition:'BEFORE',weight_kg:71.8},
      {uuid:'start',date:dateAt(-10),condition:'BEFORE',weight_kg:71,body_fat_percent:22.2}
    ]
    await page.goto(start+'/workouts?date='+dateAt(0))
    await fill('운동 종목','레그 프레스')
    await page.getByText(/다음에는 11회/).waitFor()
    await fill('횟수','5')
    assert(await page.getByRole('button',{name:'지난 세트 가져오기'}).isDisabled())
    await fill('횟수','')
    await click('지난 세트 가져오기')
    assert.equal(await page.getByLabel('횟수').last().inputValue(),'10')
    assert(await page.getByRole('button',{name:'지난 세트 가져오기'}).isDisabled())
    assert.equal(rows.sessions.length,3)
    await fill('기록 날짜',dateAt(-8))
    await fill('운동 종목','레그 프레스')
    await page.locator('.exercise-heading').first().waitFor()
    assert.equal(await page.getByRole('button',{name:'지난 세트 가져오기'}).count(),0)
    requests=[]
    await click('차트')
    const selectMetric = async value=>{
      await page.getByLabel('차트 지표').selectOption(value)
      await page.locator(value==='body' ? '[aria-label="인바디 변화"]' : '[data-chart-ready]').waitFor()
    }
    await page.getByText('기간 합계 · 운동 2일').waitFor()
    assert.deepEqual(requests.map(item=>item.kind),['stats'])
    await page.getByText('1일 · 2회',{exact:true}).first().waitFor()
    const capture = async name=>{
      if (process.argv.includes('--screenshots')) {
        await page.setViewportSize({width:360,height:800})
        await page.locator('main.workout').screenshot({path:path.join(require('node:os').tmpdir(),'gw-'+name+'.png')})
        await page.setViewportSize({width:1440,height:900})
      }
    }
    await capture('calendar')
    await page.getByRole('button',{name:dateAt(-1)+' 2회'}).tap()
    await page.getByText('하루 합계').waitFor()
    await click('‹ 차트로 돌아가기')
    assert.equal(await page.getByLabel('종료일').inputValue(),dateAt(0))
    await selectMetric('exercise')
    await page.getByText('같은 중량에서 2회 증가').first().waitFor()
    await capture("exercise")
    const slider=page.getByRole('slider')
    await slider.press('ArrowLeft')
    await slider.press('Enter')
    await page.getByText('하루 합계').waitFor()
    assert.equal(await page.getByLabel('기록 날짜').inputValue(),dateAt(-8))
    await click('수정')
    await fill('횟수','7')
    await click('수정 저장')
    await page.getByText('기록을 저장했습니다.').waitFor()
    await click('‹ 차트로 돌아가기')
    await page.getByText('같은 중량에서 3회 증가').first().waitFor()
    const exercise=page.getByLabel('운동 종목',{exact:true})
    await exercise.selectOption({label:'레그 프레스 · 기구 B · 전체 중량'})
    await page.getByText('90 kg × 6회').first().waitFor()
    await exercise.selectOption({label:'푸시업 · 맨몸'})
    await page.locator('.trend strong').filter({hasText:'14회'}).waitFor()
    await exercise.selectOption({label:'풀업 · 보조 중량'})
    await page.getByText('보조 10 kg × 8회').first().waitFor()
    await selectMetric('distance')
    await page.getByText('2 km · 미입력 1건',{exact:true}).first().waitFor()
    await selectMetric('volume')
    await page.getByText(/부분 합계 · 중량 계산 불가 3세트 제외/).waitFor()
    await page.getByLabel('집계 단위').selectOption({label:'월간'})
    await page.getByText('월간 총 중량').waitFor()
    assert.equal(await page.locator('.bars button').count(),3)
    await selectMetric('part')
    await page.getByText('미분류',{exact:true}).first().waitFor()
    await page.getByText('6세트 · 2일 · 75%').waitFor()
    await page.getByRole('button',{name:/미분류/}).click()
    await page.getByText('테스트 종목',{exact:true}).waitFor()
    await capture('parts')
    await selectMetric('running')
    await page.getByText('9분 21초/km',{exact:true}).waitFor()
    await page.getByLabel('일별 추이').selectOption('heart_rates')
    await page.getByText('이 기간에는 해당 수치가 없습니다.').waitFor()
    await page.getByLabel('일별 추이').selectOption('average_speed_kmh')
    await page.getByLabel('집계 단위').selectOption({label:'월간'})
    for(const [width,height] of [[360,800],[390,844],[768,1024],[1280,800],[1440,900],[768,430]]) {
      await page.setViewportSize({width,height})
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    await capture('running')
    requests=[]
    await selectMetric('body')
    assert.deepEqual(requests.map(item=>item.kind),['inbody'])
    await page.getByLabel('측정 조건 필터').selectOption('BEFORE')
    await page.getByText('-0.8%p',{exact:true}).waitFor()
    await page.getByLabel('인바디 지표').selectOption('body_fat_percent')
    await capture('body')
    await page.getByRole('slider',{name:'체지방률 기록 선택'}).press('Enter')
    await page.waitForFunction(()=>document.activeElement?.id==='record-before')
    await click('‹ 차트로 돌아가기')
    await page.getByText('-0.8%p',{exact:true}).waitFor()
    statsError=true
    await page.getByLabel('차트 지표').selectOption('sets')
    await page.getByText('기록을 불러오지 못했습니다.').waitFor()
    statsError=false
    await click('다시 시도')
    await page.getByText('주간 근력 세트').waitFor()
    await fill('시작일',dateAt(0))
    await page.getByText('이 기간에 운동 기록이 없습니다.').waitFor()
    await selectMetric('running')
    await page.getByText('러닝 기록이 없습니다.').waitFor()
    await selectMetric('part')
    await page.getByText('근력 기록이 없습니다.').waitFor()
    await fill('시작일',dateAt(-366))
    await page.getByText('조회 기간을 1일부터 366일 이내로 선택하세요.').waitFor()
    rows.sessions=Array.from({length:101},(_,index)=>fixture(-index))
    await fill('시작일',dateAt(-100))
    await page.getByText('기간 합계 · 운동 101일').waitFor()
    await selectMetric('part')
    await page.locator('[data-chart-ready] strong').filter({hasText:'303세트'}).waitFor()
    assert.deepEqual(errors,[])
    console.log('PASS history, calendar, trends, return, conditions, retry, pagination')
  } finally {
    await browser?.close()
    server?.kill()
    service.close()
  }
})()
