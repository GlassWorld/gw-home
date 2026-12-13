// 빌드한 Nuxt 서버와 로컬 메모 API 대역으로 편집 순서와 화면 전환을 확인한다.
const path = require('node:path')
const http = require('node:http')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const { chromium } = require(path.resolve(process.argv[2]))
const start = 'http://127.0.0.1:19218'
const api = 'http://127.0.0.1:19217'
const work = { work_unit_uuid: randomUUID(), title: '12월 DB 정기 점검', status: 'IN_PROGRESS', use_yn: 'Y' }
const folders = ['업무', '개발', '개인'].map(name => ({ uuid: randomUUID(), name }))
function sample(title, body, folder, tags, pinned = false) {
  return {
    summary: { uuid: randomUUID(), folder_uuid: folders[folder]?.uuid ?? null, updated_at: new Date().toISOString(),
      title, preview: body, work_unit_uuid: null, tags, starred: false, trashed: false, version: 1, pinned },
    body, code: null, checks: []
  }
}
const first = sample('테이블 용량 조회 SQL', '인덱스를 포함해 용량이 가장 큰 테이블 10개를 조회한다.', 1, ['SQL', 'PostgreSQL'], true)
first.summary.work_unit_uuid = work.work_unit_uuid
first.summary.starred = true
first.code = 'SELECT relname,\n       pg_total_relation_size(relid) AS bytes\nFROM pg_stat_user_tables\nORDER BY bytes DESC\nLIMIT 10;'
first.checks = [{ text: '개발 DB에서 쿼리 확인', done: true }, { text: '운영 반영 전후 용량 비교', done: false }]
const items = [first, sample('배포 체크리스트', '배포 전후에 꼭 확인할 항목', 0, ['배포'], true),
  sample('회원 관리 회의록', '가입 화면 수정', 0, ['회의']), sample('Docker 로그 확인', '최근 30분간 API 로그 확인', 1, ['배포']),
  sample('', '다음 주 공유할 내용', -1, []), sample('주말에 해볼 것들', '운동 기록 정리', 2, [])]
let failure = 0, delay = 0, writes = 0, failRead = false
function fixture(method, url, body) {
  const p = url.pathname
  if (p.endsWith('accounts/me')) return { login_id: 'tester', role: 'USER', member_account_uuid: randomUUID() }
  if (p.endsWith('profiles/me')) return { nickname: '로컬 검증', member_profile_uuid: randomUUID() }
  if (p.endsWith('navigation-favorites')) return { favorite_menus: ['/notes'] }
  if (p.endsWith('work-units/options')) return [work]
  if (!p.startsWith('/api/v1/notes')) return []
  if (p.endsWith('folders')) {
    const folder = { name: body.name, uuid: randomUUID() }
    folders.push(folder)
    return folder
  }
  const uuid = p.split('/')[4]
  const row = items.find(n => n.summary.uuid === uuid)
  if (method === 'GET') {
    if (uuid) return row
    const term = url.searchParams.get('keyword') || ''
    return { folders, notes: items.filter(n => JSON.stringify(n).includes(term)).map(n => n.summary) }
  }
  writes++
  if (row) assert.equal(body.version, row.summary.version)
  if (p.endsWith('/trash')) {
    row.summary.version++
    row.summary.trashed = body.trashed
    return row.summary
  }
  const item = row || sample('', '', -1, [])
  if (!row) items.push(item)
  const { checks, body: content, code, ...summary } = body
  Object.assign(item, { checks, body: content, code })
  Object.assign(item.summary, summary, { updated_at: new Date().toISOString(), version: body.version + 1, preview: content })
  return item
}
const service = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', start)
  res.setHeader('Access-Control-Allow-Headers', 'authorization,content-type')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS')
  res.setHeader('Content-Type', 'application/json')
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
  let text = ''
  for await (const chunk of req) text += chunk
  const read = req.method === 'GET'
  const status = read ? (failRead && req.url.endsWith('/notes') ? 400 : 0) : failure
  const data = status ? null : fixture(req.method, new URL(req.url, api), text ? JSON.parse(text) : {})
  setTimeout(() => { res.writeHead(status || 200); res.end(JSON.stringify({ success: !status, data })) }, read ? 0 : delay)
})

;(async () => {
  let browser, server
  try {
    await new Promise(resolve => service.listen(19217, '127.0.0.1', resolve))
    server = spawn(process.execPath, [path.resolve(process.argv[3] || path.join(__dirname, '../.output/server/index.mjs'))],
      { windowsHide: true, env: { ...process.env, NITRO_HOST: '127.0.0.1', PORT: '19218', NITRO_PORT: '19218', NUXT_PUBLIC_API_BASE: api } })
    for (let i = 0; i < 50; i++) {
      try { await fetch(start + '/login'); break } catch { await new Promise(resolve => setTimeout(resolve, 100)) }
    }
    browser = await chromium.launch({ headless: true, channel: 'chrome' })
    const context = await browser.newContext({ timezoneId: 'Asia/Seoul', hasTouch: true, viewport: { width: 1440, height: 900 } })
    await context.addCookies([{ url: start, name: 'gw-home-access-token', value: 'fixture' }])
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(4500)
    const button = name => page.locator('.workspace').getByRole('button', { name, exact: true })
    const body = page.getByLabel('메모 본문')
    const saved = () => page.getByText('✓ 저장됨').waitFor()
    const row = page.locator('.note-list .row')
    const screenToggle = page.locator('.screen-toggle')
    async function checkFullscreen() {
      await page.locator('.notes-fullscreen .workspace').waitFor()
      // 모바일 메뉴는 닫힘 애니메이션이 끝난 후 DOM에서 제거된다.
      await page.locator('.app-sidebar, .app-header, .app-footer').first().waitFor({ state: 'detached' })
      assert(await page.evaluate(() => {
        const frame = document.querySelector('.workspace').getBoundingClientRect()
        const toggle = document.querySelector('.screen-toggle').getBoundingClientRect()
        const overlaps = Array.from(document.querySelectorAll('.note-bar button, .note-bar select, .note-bar strong')).some(el => {
          const rect = el.getBoundingClientRect()
          return rect.width && rect.left < toggle.right && rect.right > toggle.left && rect.bottom > toggle.top && rect.top < toggle.bottom
        })
        return !overlaps && Math.abs(frame.width - innerWidth) < 2 && Math.abs(frame.height - innerHeight) < 2
      }), '전체 화면 크기 또는 버튼 배치 오류')
    }
    await page.goto(start + '/notes')
    await body.waitFor()
    for (const [width, height] of [[1440,900],[1280,800],[768,1024],[320,700],[360,800],[390,844],[820,430]]) {
      await page.setViewportSize({ width, height })
      await checkFullscreen()
      if (width < 680) {
        await screenToggle.click()
        await page.locator('.app-header').waitFor()
        await screenToggle.click()
        await row.first().click()
        await checkFullscreen()
      }
      await body.waitFor()
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      if (process.env.NOTES_SHOTS) await page.screenshot({ path: path.join(process.env.NOTES_SHOTS, 'notes-' + width + '.png') })
      if (width < 680) await button('목록으로').click()
    }
    console.log('PASS responsive layout')
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.getByLabel('운영 반영 전후 용량 비교').check()
    await row.nth(1).click()
    await page.waitForFunction(() => document.querySelector('.note-editor .title')?.value === '배포 체크리스트')
    assert(first.checks[1].done)
    const quick = page.getByLabel('빠른 메모 입력')
    await quick.fill('제목 없는 기록')
    await quick.press('Enter')
    await page.waitForFunction(() => document.querySelector('.note-body')?.value === '제목 없는 기록')
    await saved()
    const last = items.at(-1)
    assert.equal(last.summary.title, '')
    delay = 430
    const before = writes
    await body.fill('수정 1')
    await page.getByText('저장 중…').waitFor()
    await screenToggle.click()
    await page.locator('.app-sidebar').waitFor()
    assert.equal(await body.inputValue(), '수정 1')
    await screenToggle.click()
    await checkFullscreen()
    await body.fill('수정 2')
    await saved()
    assert.equal(writes, before + 2)
    assert.equal(last.body, '수정 2')
    delay = 0
    await button('업무 연결').click()
    await page.getByRole('combobox', { name: '업무 연결' }).click()
    await page.getByRole('option', { name: work.title }).click()
    await button('태그 추가').click()
    await page.getByLabel('태그 이름').fill('테스트')
    await page.getByLabel('태그 이름').press('Enter')
    await page.getByLabel('메모 폴더').selectOption(folders[0].uuid)
    await button('코드 블록').click()
    await page.getByLabel('코드 입력').fill('SELECT 42')
    await button('완료').click()
    await saved()
    assert.equal(last.code, 'SELECT 42')
    assert.equal(last.summary.folder_uuid, folders[0].uuid)
    assert.equal(last.summary.work_unit_uuid, work.work_unit_uuid)
    assert.deepEqual(last.summary.tags, ['테스트'])
    await button('폴더 추가').click()
    await page.getByLabel('폴더 이름').fill('연구')
    await button('폴더 저장').click()
    await page.locator('.note-navigation').getByText('연구').waitFor()
    await button('상단 고정').click()
    await page.locator('.note-editor .star').click()
    await saved()
    assert(last.summary.starred && last.summary.pinned)
    await button('메모 검색').click()
    await page.getByLabel('검색어').fill('SELECT 42')
    await page.waitForFunction(() => document.querySelectorAll('.note-list .row').length === 1)
    await button('검색 닫기').click()
    await page.locator('.note-navigation .filter').filter({ hasText: '연구' }).click()
    await page.getByText('한 줄로 시작해도 좋아요.').waitFor()
    await page.locator('.note-navigation .filter').filter({ hasText: '전체 메모' }).click()
    await page.locator('.note-list .row').filter({ hasText: '수정 2' }).click()
    await page.waitForFunction(() => document.querySelector('.note-body')?.value === '수정 2')
    console.log('PASS quick capture, serialized saves, work, tags, folder, code and search')
    failure = 400
    await body.fill('실패 후 유지')
    await row.last().click()
    await page.getByText('저장 실패').waitFor()
    assert.equal(await body.inputValue(), '실패 후 유지')
    failure = 0
    await button('다시 시도').click()
    await saved()
    assert.equal(last.body, '실패 후 유지')
    failure = 409
    await body.fill('충돌 편집본')
    await button('사본으로 저장').waitFor()
    failure = 0
    await button('사본으로 저장').click()
    await saved()
    assert.equal(items.at(-1).body, '충돌 편집본')
    assert.equal(last.body, '실패 후 유지')
    await button('더보기').click()
    await button('휴지통으로 이동').click()
    await page.locator('.note-navigation .filter').filter({ hasText: '휴지통' }).click()
    await button('복원').click()
    await page.getByText('휴지통이 비어 있습니다.').waitFor()
    failRead = true
    await page.reload()
    await page.getByText('메모를 불러오지 못했습니다.').waitFor()
    await screenToggle.click()
    await page.locator('.app-header').waitFor()
    await screenToggle.click()
    failRead = false
    await page.getByRole('button', { name: '다시 시도' }).click()
    await body.waitFor()
    await screenToggle.click()
    await page.locator('.app-sidebar a[href="/dashboard"]').click()
    await page.waitForURL(start + '/dashboard')
    await page.locator('.app-header').waitFor()
    await page.locator('.app-sidebar a[href="/notes"]').click()
    await body.waitFor()
    await checkFullscreen()
    await page.goBack()
    await page.waitForURL(start + '/dashboard')
    await page.locator('.app-header').waitFor()
    await page.locator('.app-sidebar').waitFor()
    await page.locator('.notes-fullscreen').waitFor({ state: 'detached' })
    console.log('PASS full screen, menu, save in progress, error state and route return')
    assert.deepEqual(errors, [])
    console.log('PASS failed save, retry, conflict, trash, restore, reload')
  } finally {
    await browser?.close()
    server?.kill()
    service.close()
  }
})()
