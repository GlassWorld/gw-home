// 가상 Sites 요청과 로컬 응답 대역으로 조회·등록 권한, UUID, 실패 처리를 검증한다.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import worker from './server/index.js'

const env = {
  SITE_OWNER_ID:'tester',
  HOME_API_ORIGIN:'https://example.invalid',
  WORKOUT_API_KEY:'wkt_'+randomBytes(32).toString('base64url')
}
const calls = []
async function invoke(method, params, owner = 'tester') {
  const request = new Request('https://example.invalid/mcp',{
    method:'POST', headers:{'oai-authenticated-user-id':owner},
    body:JSON.stringify({id:1, jsonrpc:'2.0', method, params})
  })
  return (await (await worker.fetch(request,env)).json()).result
}

globalThis.fetch = async (url, options) => {
  const body = JSON.parse(options.body)
  calls.push({url,body})
  const key = env.WORKOUT_API_KEY
  assert.equal(options.headers.Authorization, 'Bearer ' + key)
  assert.equal(options.redirect,'manual')
  return Response.json({success:true,data:{uuid:body.uuid,date:body.date}})
}
assert.equal((await invoke('server/discover')).supportedVersions[0],'2026-07-28')
const {tools} = await invoke('tools/list')
assert.equal(tools.length,10)
assert.equal(tools.filter(tool => tool.annotations?.readOnlyHint).length,5)
const exercise = {
  name:'create_workout_session',
  arguments:{date:'2026-12-15',request_id:'sample',exercises:[
    {name:'스쿼트',kind:'STRENGTH',sets:[{reps:12,set_count:3,weight_type:'TOTAL',weight_kg:50}]},
    {name:'러닝',kind:'CARDIO',duration_seconds:1521,distance_km:2.71,calories_kcal:210,speed_kmh:6.4,heart_rate_bpm:135}
  ]}
}
assert((await invoke('tools/call',exercise,'other')).isError)
assert((await invoke('tools/call',{...exercise,arguments:{...exercise.arguments,owner:'other'}})).isError)
assert((await invoke('tools/call',{name:'delete'})).isError)
assert.equal(calls.length,0)
for(let i=0;i<2;i++) assert.equal((await invoke('tools/call',exercise)).isError,false)
assert.equal(calls[0].body.uuid,calls[1].body.uuid)
assert.equal(calls[0].url,env.HOME_API_ORIGIN+'/api/v1/workout-tools/sessions')
assert.equal(calls[0].body.exercises[0].sets[0].set_count,3)
assert.equal(calls[0].body.exercises[0].duration_seconds,undefined)
const body = {name:'create_inbody_measurement',arguments:{request_id:'sample',date:'2026-12-15',weight_kg:70.2}}
assert.equal((await invoke('tools/call',body)).isError,false)
assert.notEqual(calls[0].body.uuid,calls[2].body.uuid)
globalThis.fetch = async () => Response.json({success:false},{status:409})
assert((await invoke('tools/call',body)).isError)
globalThis.fetch = async () => {throw new Error('offline')}
assert((await invoke('tools/call',exercise)).isError)

const range = {from:'2026-12-01',to:'2026-12-31'}
const query = {name:'list_workout_sessions',arguments:range}
assert.match((await invoke('tools/call',query)).content[0].text,/조회에 실패/)
const reads = []
const page = {page:1,size:5,total_count:1,total_pages:1}
const updated_at = '2026-12-15T01:00:00.123456Z'
const records = {
  rules:{content:'# 일정\n- 휴식 포함',updated_at,idx:1},
  catalog:[{name:'스쿼트',category_name:'하체',icon_key:'squat',kind:'STRENGTH'}],
  sessions:{...page,content:[{...calls[0].body,updated_at,memo:'기록',idx:7}]},
  stats:{totals:{sets:3},series:[],parts:[{name:'하체',sets:3}],running:{count:1,seconds:1521}},
  inbody:{...page,content:[{...calls[2].body,updated_at}]}
}
globalThis.fetch = async (url,options) => {
  reads.push({url,options})
  const target = new URL(url)
  const data = target.searchParams.get('page') === '2' ? {...page,page:2,content:[]} :
    records[target.pathname.split('/').pop()]
  return Response.json({success:true,data})
}
assert((await invoke('tools/call',query,'other')).isError)
for (const extra of [{owner:'other'},{size:21},{page:0},{from:'2026-02-30'},{from:'2025-01-01'},{to:'2026-11-30'}]) {
  assert((await invoke('tools/call',{...query,arguments:{...range,...extra}})).isError)
}
const token = env.WORKOUT_API_KEY
delete env.WORKOUT_API_KEY
assert((await invoke('tools/call',query)).isError)
env.WORKOUT_API_KEY = token
assert.equal(reads.length,0)
async function read(name,args=range) {
  const result = await invoke('tools/call',{name,arguments:args})
  assert.equal(result.isError,false)
  const payload = JSON.parse(result.content[0].text)
  if (name === query.name || name === 'get_workout_rules') assert.deepEqual(result.structuredContent,payload)
  return payload
}
const saved = (await read(query.name)).content[0]
assert.deepEqual(saved,{...calls[0].body,updated_at,memo:'기록'})
assert.equal(reads[0].url,env.HOME_API_ORIGIN+'/api/v1/workout-tools/sessions?from=2026-12-01&to=2026-12-31&page=1&size=5')
assert.deepEqual(await read(query.name,{...range,page:2}),{...range,...page,page:2,content:[]})
assert.deepEqual((await read('list_inbody_measurements')).content,[{...calls[2].body,updated_at}])
assert.deepEqual(await read('get_workout_stats'),{...range,...records.stats})
assert.deepEqual(await read('get_workout_catalog',{}),[{name:'스쿼트',category_name:'하체',kind:'STRENGTH'}])
const rulesRequest = {name:'get_workout_rules',arguments:{}}
assert.deepEqual(await read(rulesRequest.name,{}),{registered:true,content:records.rules.content,updated_at})
assert.equal(reads.at(-1).url,env.HOME_API_ORIGIN+'/api/v1/workout-tools/rules')
assert((await invoke('tools/call',{...rulesRequest,arguments:{owner:'other'}})).isError)
records.rules = {content:null,updated_at:null}
assert.deepEqual(await read(rulesRequest.name,{}),{registered:false,...records.rules})
records.rules = {}
assert((await invoke('tools/call',rulesRequest)).isError)
for (const {options} of reads) {
  assert.equal(options.method,'GET')
  assert.equal(options.redirect,'manual')
  assert.equal(options.headers.Authorization,'Bearer '+token)
}
const editRules = args => invoke('tools/call',{name:'update_workout_rules',arguments:args})
const remove = {action:'remove',updated_at,before:'마지막 규칙',confirm_all:true}
const requests = []
const nextRules = {content:'새 규칙',updated_at:'2026-12-16T01:00:00.123456Z'}
globalThis.fetch = async (url, options) => {
  requests.push({url,options})
  return Response.json({success:true,data:records.rules})
}
for (const args of [{},{action:'create',after:' '},{action:'append',after:'규칙'},
    {...remove,owner:'other'},{...remove,confirm_all:'true'},{action:'replace',updated_at,before:'기존'}]) {
  assert((await editRules(args)).isError)
}
assert.equal(requests.length,0)
for (const args of [{action:'create',after:'새 규칙'},{action:'append',after:'새 규칙',updated_at},
    {action:'replace',before:'기존',after:'새 규칙',updated_at},{action:'remove',before:'기존',updated_at},remove]) {
  records.rules = args.confirm_all ? {content:null,updated_at:null} : nextRules
  const result = await editRules(args)
  assert.equal(result.isError,false)
  assert.deepEqual(result.structuredContent,{registered:!args.confirm_all,...records.rules})
  assert.deepEqual(JSON.parse(result.content[0].text),result.structuredContent)
  const [write,verify] = requests.splice(0)
  assert.equal(write.url,env.HOME_API_ORIGIN+'/api/v1/workout-tools/rules')
  assert.equal(write.options.method,'PATCH')
  assert.equal(write.options.headers.Authorization,'Bearer '+token)
  assert.deepEqual(JSON.parse(write.options.body),args)
  assert.equal(verify.options.method,'GET')
  assert.equal(verify.url,write.url)
}
globalThis.fetch = async (_, options) => Response.json({success:true,data:options.method==='GET'?nextRules:records.rules})
assert((await editRules(remove)).isError)
globalThis.fetch = async () => new Response(null,{status:409})
assert((await editRules(remove)).isError)
globalThis.fetch = async () => {throw Error('timeout')}
assert((await editRules(remove)).isError)
globalThis.fetch = async () => Response.json({success:true,data:{}})
const invalidPage = await invoke('tools/call',query)
assert(invalidPage.isError)
assert.equal(invalidPage.structuredContent,undefined)
globalThis.fetch = async () => new Response(null,{status:403})
assert((await invoke('tools/call',query)).isError)
for (const [name,path,uuid,fields] of [
  ['update_workout_session','sessions',saved.uuid,{exercise_number:2,calories_kcal:212,speed_kmh:6.5,heart_rate_bpm:131}],
  ['update_workout_session','sessions',saved.uuid,{exercise_number:1,set_number:3,weight_kg:55}],
  ['update_inbody_measurement','inbody',calls[2].body.uuid,{body_fat_percent:21.2}]
]) {
  const params = {name,arguments:{uuid,updated_at,...fields}}
  let count = 0
  globalThis.fetch = async (url,options) => {
    count++
    assert.equal(url,env.HOME_API_ORIGIN+'/api/v1/workout-tools/'+path+'/'+uuid)
    assert.equal(options.method,'PATCH')
    assert.equal(options.headers.Authorization,'Bearer '+token)
    assert.deepEqual(JSON.parse(options.body),{updated_at,...fields})
    return Response.json({success:true,data:{uuid,date:'2026-12-15'}})
  }
  assert((await invoke('tools/call',params,'other')).isError)
  for(const extra of [{updated_at:null},{uuid:'../sessions'},{request_id:'x'},{date:'2026-12-12'}]) {
    assert((await invoke('tools/call',{name,arguments:{...params.arguments,...extra}})).isError)
  }
  assert.equal(count,0)
  assert.equal((await invoke('tools/call',params)).isError,false)
  assert.equal(count,1)
  globalThis.fetch = async () => new Response(null,{status:409})
  assert.match((await invoke('tools/call',params)).content[0].text,/변경되었습니다/)
  globalThis.fetch = async () => {throw new Error('offline')}
  assert.match((await invoke('tools/call',params)).content[0].text,/수정 여부/)
}

const setupRequest = new Request('https://example.invalid/',{headers:{'oai-authenticated-user-id':'tester'}})
const html = await (await worker.fetch(setupRequest,env)).text()
assert(html.includes('연결 설정을 마쳤습니다'))
assert(!html.includes(env.WORKOUT_API_KEY))
assert.equal((await worker.fetch(setupRequest,{...env,SITE_OWNER_ID:'another'})).status,403)
assert((await (await worker.fetch(setupRequest,{})).text()).includes('<output>tester</output>'))
console.log('PASS connector reads, writes, patches, ownership, scope, retries, failure handling and setup')
