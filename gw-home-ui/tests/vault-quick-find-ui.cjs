// 빌드한 Nuxt 서버와 로컬 가상 데이터로 자격증명 빠른 찾기를 확인한다.
const path = require('node:path')
const fs = require('node:fs')
const http = require('node:http')
const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const { chromium } = require(path.resolve(process.argv[2]))
const start = 'http://127.0.0.1:19218'
const api = 'http://127.0.0.1:19217'
const owner = randomUUID()
let account = owner
const tags = ['업무', '개인', '개발', '운영', '서버', '메일', '클라우드', '테스트', '디자인', '쇼핑', '아주긴태그이름'.repeat(6)]
  .map((name, i) => ({ category_uuid: randomUUID(), name, sort_order: i, color: ['#4589ff','#2fcabe','#af80fe','#ff8b49','#f174af','#56bed8','#9778ff','#75c966'][i] }))
const items = [
  ['프로젝트 포털', 'team@example.test', [0, 3], '월간 일정 확인'],
  ['GitHub', 'glass-dev', [0, 2], '소스 코드'],
  ['Google Workspace', 'work@example.test', [0, 5, 6]],
  ['클라우드 콘솔', 'cloud-admin', [3, 4, 6]],
  ['개인 메일', 'hello@example.test', [1, 5]],
  ['테스트 서버', null, [2, 4, 7]],
  ['디자인 보드', 'design-team', [0, 8]],
  ['개인 쇼핑', 'glass', [1, 9]],
  ['긴 제목 테스트'.repeat(20), 'long'.repeat(42), [10, 3, 7, 8, 4], '예시메모'.repeat(90)],
  ...Array.from({length:27}, (_, i) => ['보관 계정 ' + (i + 1), 'demo' + i, i === 25 ? [] : [i % 8]])
].map(([title, login_id, assigned, memo]) => ({
  title, login_id, memo, credential_uuid: randomUUID(), categories: assigned.map(i => tags[i])
}))
let failList = false, empty = false, failCopy = false, failSave = false, slow = 0
const reads = [], passwords = [], writes = []
function fixture(method, url, body) {
  const p = url.pathname
  if (p.endsWith('accounts/me')) return { login_id: 'tester', role: account === owner ? 'USER' : 'ADMIN', member_account_uuid: account }
  if (p.endsWith('profiles/me')) return { nickname: '로컬 검증', member_profile_uuid: randomUUID() }
  if (p.endsWith('navigation-favorites')) return { favorite_menus: ['/vault'] }
  if (p.endsWith('/password')) {
    assert.equal(method, 'POST')
    passwords.push(p.split('/').at(-2))
    return { password: '  mock secret  ' }
  }
  if (p.endsWith('/vault/categories')) {
    if (account === owner) return tags
    return tags.concat(Array.from({length:25}, (_, i) => ({
      category_uuid: randomUUID(), name: '추가 태그 ' + (i + 1), sort_order: 11 + i
    })))
  }
  if (p.includes('/vault/credentials')) {
    if (method === 'GET') { reads.push(url.search); return empty ? [] : items }
    writes.push({method, body})
    return items[0]
  }
  return []
}
const service = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', start)
  res.setHeader('Access-Control-Allow-Headers', 'authorization,content-type')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
  res.setHeader('Content-Type', 'application/json')
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
  let text = ''
  for await (const chunk of req) text += chunk
  const read = req.method === 'GET'
  const failed = (failList && req.url.endsWith('/vault/credentials')) ||
    (failCopy && req.url.endsWith('/password')) || (failSave && req.method === 'PUT')
  const status = failed ? 400 : 0
  const data = status ? null : fixture(req.method, new URL(req.url, api), text ? JSON.parse(text) : {})
  setTimeout(() => { res.writeHead(status || 200); res.end(JSON.stringify({ success: !status, data })) }, read && req.url.endsWith('/credentials') ? slow : 0)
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
    const context = await browser.newContext({ timezoneId: 'Asia/Seoul', hasTouch: false, viewport: { width: 1440, height: 900 } })
    await context.addCookies([{ url: start, name: 'gw-home-access-token', value: 'fixture' }])
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(4500)

    const button = name => page.getByRole('button', { name, exact: true }).first()
    // 시스템 클립보드에는 아무것도 기록하지 않는다.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        write: async items => { window.copied = await (await items[0].getType('text/plain')).text() },
        writeText: async value => { window.copied = value }
      } })
    })
    const input = page.getByRole('searchbox', {name:'자격증명 검색'})
    const rows = page.locator('.vault-result')
    const tag = name => page.locator('.tag-tray .vault-tag').filter({hasText: '#' + name}).first()
    const current = page.locator('.vault-result[aria-current="true"]')
    const count = async expected => {
      await page.waitForFunction(n => document.querySelectorAll('.vault-result').length === n, expected)
    }
    const visit = async (suffix = '') => {
      await page.goto(start + '/vault' + suffix, { waitUntil: 'networkidle' })
      await rows.first().waitFor()
    }
    const capture = async name => {
      if (process.argv[4]) {
        fs.mkdirSync(process.argv[4], { recursive: true })
        await page.screenshot({ path: path.join(process.argv[4], name + '.png'), animations: 'disabled' })
      }
    }
    const noOverflow = async () => {
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 &&
        [...document.querySelectorAll('.results, .vault-result, .tag-tray')].every(el => el.scrollWidth <= el.clientWidth + 1)))
    }

    // 가로 스크롤이 없어도 카드 높이가 줄어들어 다음 행과 겹칠 수 있다.
    const verifyGeometry = async (target, cards) => {
      const layout = await target.evaluate(() => {
        const bounds = element => element.getBoundingClientRect()
        const root = document.querySelector('.vault-page')
        const list = root.querySelector('.results')
        const entries = [...list.querySelectorAll('.vault-result')]
        const rects = entries.map(bounds)
        const issues = []
        const overlaps = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
        rects.forEach((rect, index) => {
          if (rects.slice(0, index).some(other => overlaps(rect, other))) issues.push([index, 'row overlap'])
          const identity = entries[index].querySelector('.identity')
          const left = bounds(identity).left
          if (['strong', 'small'].some(selector => Math.abs(bounds(identity.querySelector(selector)).left - left) > 1)) {
            issues.push([index, 'title or login is indented'])
          }
          const parts = [...entries[index].querySelectorAll('.identity, .memo, .tags, .copies, .copy, .star, .vault-tag')]
          for (const part of parts) {
            const box = bounds(part)
            if (box.width <= 0 || box.height <= 0 || box.top < rect.top - 1 || box.bottom > rect.bottom + 1 ||
                box.left < rect.left - 1 || box.right > rect.right + 1 || part.scrollWidth > part.clientWidth + 1) {
              issues.push([index, part.className, 'outside'])
            }
          }
          const zones = parts.filter(part => !part.matches('.copy, .vault-tag')).map(bounds)
          if (zones.some((a, i) => zones.slice(i + 1).some(b => overlaps(a, b)))) issues.push([index, 'content overlap'])
        })
        const shell = root.parentElement
        const gutter = parseFloat(getComputedStyle(root).getPropertyValue('--page-gutter'))
        return {
          issues,
          width: Math.round(bounds(root).width),
          expected: Math.min(1280, shell.clientWidth - 2 * gutter),
          columns: rects.filter(rect => Math.abs(rect.top - rects[0].top) < 1).length,
          scroll: list.scrollHeight - list.clientHeight
        }
      })
      assert.deepEqual(layout.issues, [])
      assert(Math.abs(layout.width - layout.expected) <= 1, 'common page width ' + JSON.stringify(layout))
      assert(layout.scroll <= 1, 'results must use page scrolling')
      if (cards && layout.width >= 720) assert(layout.columns >= 2)
      if (!cards || layout.width < 576) assert.equal(layout.columns, 1)
    }

    await visit()
    await count(36)
    await rows.nth(0).locator('.star').click()
    await rows.nth(2).locator('.star').click()
    for (const [width, height] of [[1920,1080],[1440,900],[1280,800],[1100,768],[768,1024],[390,844],[360,800],[820,430]]) {
      await page.setViewportSize({width, height})
      await page.mouse.move(0, 0)
      await page.evaluate(() => window.scrollTo(0, 0))
      await noOverflow()
      await verifyGeometry(page, false)
      await capture('vault-' + width)
      if (width <= 390) {
        assert(await rows.first().locator('.password span').isVisible())
        await tag('업무').click()
        await count(8)
        await noOverflow()
        await capture('vault-filter-' + width)
        await button('초기화').click()
        await count(36)
      }
      await input.fill('긴 제목')
      await count(1)
      await noOverflow()
      await input.press('Escape')
      await count(36)
      await button('카드형 보기로 전환').click()
      await rows.first().locator('.memo').waitFor()
      await page.mouse.move(0, 0)
      await noOverflow()
      await verifyGeometry(page, true)
      await capture('vault-cards-' + width)
      await input.fill('긴 제목')
      await count(1)
      await noOverflow()
      await input.press('Escape')
      await count(36)
      await verifyGeometry(page, true)
      await button('목록형 보기로 전환').click()
      await button('신규 등록').click()
      await page.locator('.vault-modal__form').waitFor()
      await page.locator('#vault-tag-search').fill('#업무')
      await page.locator('.vault-modal__form .vault-tag').click()
      await button('취소').click()
      await page.locator('.vault-modal__form').waitFor({state:'hidden'})
      console.log('PASS layout and tag selection', width, height)
    }
    const mobile = await browser.newContext({ viewport: {width: 360, height: 800}, hasTouch: true, isMobile: true })
    await mobile.addCookies([{ url: start, name: 'gw-home-access-token', value: 'fixture' }])
    const touch = await mobile.newPage()
    touch.setDefaultTimeout(4500)
    await touch.goto(start + '/vault', {waitUntil:'networkidle'})
    await touch.getByRole('button', { name: '카드형 보기로 전환' }).tap()
    await touch.locator('.vault-result.card').first().waitFor()
    await verifyGeometry(touch, true)
    assert(await touch.evaluate(() => document.querySelector('.copy').clientHeight >= 38 &&
      document.querySelector('.vault-search input').clientHeight >= 42))
    await mobile.close()
    console.log('PASS touch card layout and control heights')
    assert.equal(passwords.length,0)
    await page.setViewportSize({width:1280, height:800})
    assert.equal(reads.length, 2)
    assert.equal(await page.getByRole('link',{name:'태그 관리'}).count(), 0)
    await tag('업무').click()
    await count(8)
    await rows.first().locator('.vault-tag').filter({hasText:'운영'}).click()
    await count(1)
    await button('하나 이상').click()
    await count(13)
    await button('즐겨찾기').click()
    await count(2)
    await button('초기화').click()
    await count(36)
    await button('+3 더보기').click()
    await tag('디자인').click()
    await count(2)
    await button('초기화').click()
    await button('접기').click()
    await input.fill('#업 #운')
    await count(1)
    await button('하나 이상').click()
    await count(13)
    await input.fill('GITHUB glass 소스 #개')
    await count(1)
    assert.equal(await current.locator('strong').textContent(), 'GitHub')
    assert.equal(new URL(page.url()).search, '')
    assert.equal(reads.length, 2)
    await input.fill('missing')
    await button('검색 조건 초기화').waitFor()
    await input.press('Enter')
    await button('검색 조건 초기화').click()
    await count(36)
    await input.focus()
    await input.press('ArrowUp')
    assert.equal(await current.locator('strong').textContent(), '보관 계정 27')
    await current.waitFor()
    await page.waitForFunction(() => document.querySelector('.vault-result[aria-current="true"]').getBoundingClientRect().bottom <= innerHeight)
    await input.press('ArrowDown')
    await page.waitForFunction(() => document.querySelector('.vault-result[aria-current="true"]').getBoundingClientRect().top >= document.querySelector('.app-header').getBoundingClientRect().bottom)
    await input.press('ArrowDown')
    assert.equal(await current.locator('strong').textContent(), 'GitHub')
    await input.dispatchEvent('keydown', { key:'Enter', isComposing:true })
    await input.dispatchEvent('keydown', { key:'Enter', repeat:true })
    await input.press('Shift+Enter')
    await page.waitForFunction(() => window.copied === 'glass-dev')
    await rows.first().locator('.copy').first().click()
    await page.waitForFunction(() => window.copied === 'team@example.test')
    assert.equal(passwords.length,0)
    assert(await rows.nth(5).locator('.copy').first().isDisabled())
    await input.press('Enter')
    await page.waitForFunction(() => window.copied === '  mock secret  ')
    assert.deepEqual(passwords, [items[0].credential_uuid])
    assert(!(await page.locator('body').innerText()).includes('mock secret'))
    await rows.nth(1).locator('.password').click()
    await page.waitForFunction(() => !document.querySelector('.password').disabled)
    assert.equal(passwords[1], items[1].credential_uuid)
    await input.fill('테스트 서버')
    await count(2)
    await input.fill('테스트 서버 #개발')
    await count(1)
    await input.press('Shift+Enter')
    await page.getByText('등록된 아이디가 없습니다.', {exact:true}).first().waitFor()
    assert.equal(passwords.length, 2)
    await input.press('Escape')
    await count(36)
    console.log('PASS tag counts, match modes, multi-keyword, keyboard, IME and isolated copies')

    await visit()
    await button('즐겨찾기').click()
    await count(2)
    const local = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), 'gw.vault.favorites.' + owner)
    assert.deepEqual(local, [items[0].credential_uuid, items[2].credential_uuid])
    account = randomUUID()
    await visit()
    assert.equal(await page.getByRole('link',{name:'태그 관리'}).count(), 1)
    await page.setViewportSize({width: 1280, height: 720})
    await button('+28 더보기').click()
    assert.equal(await page.locator('.tag-tray .vault-tag').count(), 36)
    await noOverflow()
    assert(await page.evaluate(() => {
      const finder = document.querySelector('.finder')
      return finder.scrollHeight <= finder.clientHeight + 1
    }))
    await page.setViewportSize({width: 360, height: 800})
    await noOverflow()
    await button('접기').click()
    await page.setViewportSize({width: 1280, height: 800})
    await button('즐겨찾기').click()
    await button('검색 조건 초기화').waitFor()
    account = owner
    await visit('?categoryUuid=' + tags[0].category_uuid)
    await count(8)
    await visit('?categoryUuids=' + tags[0].category_uuid + ',' + tags[3].category_uuid)
    await count(13)
    await visit('?keyword=glass-dev')
    await count(1)
    assert(reads.every(query => !query))
    console.log('PASS local favorites, account isolation, admin access and previous query links')

    await visit()
    await rows.first().locator('.identity').click()
    await button('15초간 보기').waitFor()
    assert.equal(passwords.length, 2)
    await button('15초간 보기').click()
    await button('숨기기').click()
    const shown = page.locator('.credential-detail__password')
    assert.equal(await shown.textContent(), '••••••••')
    await button('수정').click()
    const password = page.locator('.vault-modal__form input[type=password]')
    await password.waitFor()
    assert.equal(await password.inputValue(), '')
    await page.locator('.vault-modal__form .vault-tag').filter({hasText:'개발'}).click()
    failSave = true
    await button('저장').click()
    await page.getByText('저장에 실패했습니다.', {exact:true}).waitFor()
    assert(await password.isVisible())
    failSave = false
    await button('저장').click()
    await password.waitFor({state:'hidden'})
    await rows.first().waitFor()
    assert.equal(passwords.length, 3)
    assert.equal(writes.at(-1).method, 'PUT')
    assert.equal(writes.at(-1).body.password, undefined)
    assert(writes.at(-1).body.category_uuids.includes(tags[2].category_uuid))
    await button('신규 등록').click()
    await page.locator('.vault-modal__form input[type=text]').first().fill('등록 테스트')
    await password.fill('  new mock  ')
    await button('저장').click()
    await password.waitFor({state:'hidden'})
    await rows.first().waitFor()
    assert.equal(writes.at(-1).method, 'POST')
    assert.equal(writes.at(-1).body.password, '  new mock  ')
    await rows.first().locator('.identity').click()
    await button('삭제').click()
    await page.getByRole('dialog').filter({hasText:'이 자격증명을 삭제할까요?'}).getByRole('button', {name:'삭제',exact:true}).click()
    await shown.waitFor({state:'hidden'})
    await rows.first().waitFor()
    assert.equal(writes.at(-1).method, 'DELETE')
    assert.equal(await rows.first().locator('.star').getAttribute('aria-pressed'), 'false')
    console.log('PASS masked detail, reveal, hide, tag edit, omitted password, create and delete')

    failList = true
    await page.goto(start + '/vault')
    await button('다시 시도').waitFor()
    failList = false
    slow = 400
    await button('다시 시도').click()
    await page.getByText('자격증명을 불러오는 중입니다.').waitFor()
    await count(36)
    slow = 0
    failCopy = true
    await rows.first().locator('.password').click()
    await page.getByText('비밀번호를 가져오거나 복사하지 못했습니다.').waitFor()
    failCopy = false
    empty = true
    await page.goto(start + '/vault')
    await button('자격증명 등록').waitFor()
    console.log('PASS loading, error, retry, copy failure and empty state')
    assert.deepEqual(errors,[])
  } finally {
    await browser?.close()
    server?.kill()
    service.close()
  }
})().catch(error => { console.error(error); process.exitCode = 1 })
