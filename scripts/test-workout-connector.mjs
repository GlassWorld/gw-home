// 가상 Sites 요청과 로컬 응답 대역으로 등록 도구의 권한, UUID, 실패 처리를 검증한다.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import worker from '../deploy/workout-connector/server/index.js'

const env = {
  SITE_OWNER_ID:'tester',
  HOME_API_ORIGIN:'https://example.invalid',
  WORKOUT_SESSION_TOKEN:randomBytes(32).toString('base64url'),
  WORKOUT_INBODY_TOKEN:randomBytes(32).toString('base64url')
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
  const key = url.endsWith('/sessions') ? env.WORKOUT_SESSION_TOKEN : env.WORKOUT_INBODY_TOKEN
  assert.equal(options.headers.Authorization, 'Bearer ' + key)
  assert.equal(options.redirect,'error')
  return Response.json({success:true,data:{uuid:body.uuid,date:body.date}})
}
assert.equal((await invoke('server/discover')).supportedVersions[0],'2026-07-28')
assert.equal((await invoke('tools/list')).tools.length,2)
const exercise = {
  name:'create_workout_session',
  arguments:{date:'2026-12-15',request_id:'sample',exercises:[
    {name:'스쿼트',kind:'STRENGTH',sets:[{reps:12,set_count:3,weight_type:'TOTAL',weight_kg:50}]}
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
console.log('PASS connector identity, scope, retries and failure handling')
