// ChatGPT Sites에서만 실행한다. 요청 본문이 사용자나 전송할 서버를 결정하지 않는다.
const number = { type: 'number', minimum: 0 }
const text = { type: 'string' }
const common = {
  request_id: { type: 'string', minLength: 1, maxLength: 128, description: '기록별 고유 요청 번호. 재전송 시 동일한 번호를 사용한다.' },
  date: { type: 'string', format: 'date', description: '실제 운동 또는 측정한 현지 날짜' },
  memo: text
}
const object = (properties, required = []) => ({ type:'object', properties, required, additionalProperties:false })
const positive = { type:'integer', minimum:1 }
const set = object({
  reps: positive, set_count: { ...positive, maximum:100 },
  weight_type: { enum:['TOTAL','PAIR','PER_HAND','BODY','ASSIST'], type:'string' },
  weight_kg: number
}, ['weight_type','set_count'])
const exercise = object({
  name:text, kind:{type:'string',enum:['STRENGTH','CARDIO']}, equipment:text, body_part:text,
  sets:{ type:'array', items:set, maxItems:100 }, duration_seconds:positive, distance_km:number
}, ['name','kind'])
const tools = [
  {
    name:'create_workout_session',
    description:'사용자가 등록을 요청한 실제 운동만 Home에 저장한다. 근력은 종목·횟수·세트 수·kg 기준 중량으로 입력한다. 시간은 묻지 않는다. 동일한 세트는 set_count로 묶는다. TOTAL 전체, PAIR 양손 동시 한 손 값, PER_HAND 한 손 기준 미상, BODY 맨몸, ASSIST 보조다. 유산소는 초 단위 시간만 필수다. 누락값은 추정하지 않는다.',
    inputSchema:object({ ...common, condition_memo:text, next_memo:text,
      exercises:{type:'array',items:exercise,minItems:1,maxItems:100}
    }, ['request_id','date','exercises'])
  },
  {
    name:'create_inbody_measurement',
    description:'사용자가 등록을 요청한 인바디 측정 한 건을 Home에 저장한다. 지표 한 개 이상을 사용하고 미측정 값은 생략한다. 체지방률은 백분율로 입력한다.',
    inputSchema:object({ ...common, weight_kg:number, skeletal_muscle_kg:number, body_fat_kg:number,
      body_fat_percent:{ ...number,maximum:100 }, bmi:number, basal_metabolic_rate_kcal:positive,
      visceral_fat_level:positive, score:positive, waist_hip_ratio:number, device_name:text,
      condition:{type:'string',enum:['BEFORE','AFTER','UNKNOWN']}
    }, ['request_id','date'])
  }
]
const message = (value, isError = false) => ({ isError, content:[{type:'text',text:JSON.stringify(value)}] })

// 한 요청을 재전송해도 같은 UUID가 사용되며 입력이 바뀌면 Home이 충돌로 처리한다.
async function requestUuid(owner, kind, key) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([owner, kind, key]))))
  bytes[6] = (bytes[6] & 15) | 128
  bytes[8] = (bytes[8] & 63) | 128
  const hex = Array.from(bytes.slice(0,16),b => b.toString(16).padStart(2,'0')).join('')
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
}

async function call(params, env, actor) {
  if (!actor || actor !== env.SITE_OWNER_ID) return message('등록 권한이 없습니다.', true)
  const tool = tools.find(item => item.name === params?.name)
  if (!tool) return message('지원하지 않는 작업입니다.', true)
  const session = tool === tools[0]
  const kind = session ? 'sessions' : 'inbody'
  const secret = session ? env.WORKOUT_SESSION_TOKEN : env.WORKOUT_INBODY_TOKEN
  if (!secret || !env.HOME_API_ORIGIN) return message('Home 연결이 설정되지 않았습니다.',true)
  const origin = new URL(env.HOME_API_ORIGIN)
  if (origin.protocol !== 'https:' || origin.username || origin.password) return message('연결 주소를 확인하세요.',true)
  const args = params.arguments
  if (!args || typeof args.request_id !== 'string' || !args.request_id.trim() || args.request_id.length > 128 ||
      !/^\d{4}-\d{2}-\d{2}$/.test(args.date) || Object.keys(args).some(k=>!Object.hasOwn(tool.inputSchema.properties,k))) {
    return message('요청 번호와 날짜, 입력 필드를 확인하세요.',true)
  }
  const {request_id, ...body} = args
  body.uuid = await requestUuid(actor,kind,request_id)
  const response = await fetch(origin.origin + '/api/v1/workout-tools/' + kind, {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(10000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer ' + secret}, body:JSON.stringify(body)
  })
  if (!response.ok) return message(response.status === 409 ? '같은 요청 번호의 기록이 이미 있습니다. Home에서 확인하세요.'
    : response.status >= 500 ? '저장 여부 미확인. 같은 요청 번호로 재시도하세요.' : '등록 거부 (' + response.status + ')', true)
  const result = await response.json()
  if (!result.success || result.data?.uuid !== body.uuid || result.data.date !== body.date) {
    return message('등록 결과가 확인되지 않았습니다. 동일한 요청 번호로 확인하세요.', true)
  }
  return message({ uuid:body.uuid, date:body.date, totals:result.data.totals,
    url:'https://home.glassworld.co.kr/workouts?date=' + body.date + '&tab=' + kind })
}

export default {
  async fetch(request, env) {
    const actor = request.headers.get('oai-authenticated-user-id')
    if (new URL(request.url).pathname !== '/mcp') {
      return new Response(actor ? 'Home 운동 연결 · 내 Sites ID ' + actor : '인증이 필요합니다.',
        {status:actor ? 200 : 401,headers:{'Cache-Control':'no-store','Content-Type':'text/plain; charset=utf-8'}})
    }
    if (request.method !== 'POST') return new Response(null,{status:405})
    const rpc = await request.json().catch(()=>null)
    const reply = data => Response.json({jsonrpc:'2.0',id:rpc?.id ?? null,...data},{headers:{'Cache-Control':'no-store'}})
    if (rpc?.method === 'server/discover') return reply({result:{supportedVersions:['2026-07-28'],capabilities:{tools:{}}}})
    if (rpc?.method === 'tools/list') return reply({result:{tools}})
    if (rpc?.method !== 'tools/call') return reply({error:{code:-32601,message:'Method not found'}})
    try { return reply({result:await call(rpc.params,env,actor)}) }
    catch { return reply({result:message('저장 여부 미확인. 같은 요청 번호로 재시도하세요.',true)}) }
  }
}
