import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import worker from '../deploy/workout-connector/server/index.js'

const base = 'https://home.glassworld.co.kr/api/v1/workout-tools'
const guide = readFileSync('docs/backend/workout-gpt.md','utf8')
const nginx = readFileSync('deploy/frontend/conf.d/home.conf','utf8')
const output = 'deploy/frontend/build/workout'
const routes = {
  update_workout_rules:['patch','rules','운동 규칙 편집'],
  get_workout_rules:['get','rules','개인 운동 규칙'],
  get_workout_catalog:['get','catalog','운동 종목'],
  list_workout_sessions:['get','sessions','운동 이력'],
  list_inbody_measurements:['get','inbody','인바디 이력'],
  get_workout_stats:['get','stats','기간별 운동 통계'],
  create_workout_session:['post','sessions','운동 등록'],
  create_inbody_measurement:['post','inbody','인바디 등록'],
  update_workout_session:['patch','sessions/{uuid}','운동 부분 수정'],
  update_inbody_measurement:['patch','inbody/{uuid}','인바디 부분 수정']
}

// 실제 MCP 목록과 공개 대상이 달라지면 배포 전에 중단한다.
const response = await worker.fetch(new Request('https://example.invalid/mcp',{
  method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list'})
}),{})
const {tools} = (await response.json()).result
assert.deepEqual(tools.map(t=>t.name).sort(),Object.keys(routes).sort())
const rules = [...nginx.matchAll(/"~(\^(?:GET|POST|PATCH):\/api\/v1\/workout-tools\/[^"]+\$)" 1;/g)]
  .map(match=>new RegExp(match[1]))
assert.equal(rules.length,4)
const allowed = route=>rules.some(rule=>rule.test(route))
for(const denied of ['POST:/rules','PUT:/rules','DELETE:/rules','PATCH:/rules/extra','DELETE:/sessions','POST:/stats','GET:/api-key','PATCH:/inbody','GET:/sessions/extra']){
  assert(!allowed(denied.replace(':',':'+new URL(base).pathname)))
}
const schemas = Object.fromEntries(tools.map(t=>[t.name,t.inputSchema]))
const uuid = {type:'string',format:'uuid'}
const date = {type:'string',format:'date'}
const text = {type:'string'}
const integer = {type:'integer'}
const number = {type:'number'}
const nullable = field=>({anyOf:[field,{type:'null'}]})
const object = (properties,required=[])=>({type:'object',properties,required})
const array = items=>({type:'array',items})
const ref = key=>({$ref:'#/components/schemas/'+key})
const totals = object({days:integer,sessions:integer,sets:integer,reps:integer,volume_kg:number,cardio_seconds:integer,excluded_count:integer})
const page = item=>object({content:array(item),page:integer,size:integer,total_count:integer,total_pages:integer})
const types = {
  Totals:totals,
  Part:object({name:text,sets:integer,days:integer,exercises:{type:'object',additionalProperties:integer}}),
  Running:object({count:integer,seconds:integer,distance_km:nullable(number),timed_seconds:integer,
    calories_kcal:nullable(integer),distances:integer,calories:integer,heart_rates:array(integer),
    average_speed_kmh:nullable(number),pace_seconds:nullable(integer)})
}
const summary = {totals:ref('Totals'),parts:array(ref('Part')),running:ref('Running')}
const results = {
  rules:object({content:nullable(text),updated_at:nullable({type:'string',format:'date-time'})},['content','updated_at']),
  catalog:array(object({uuid,category:text,category_name:text,name:text,icon_key:text,kind:text,weight_type:nullable(text)})),
  stats:object({...summary,series:array(object({date,...summary}))})
}

// HTTP 요청은 연결 서버가 만든 UUID를 사용한다. MCP 요청 번호는 Home에 전송하지 않는다.
for (const [name,kind,key] of [['create_workout_session','sessions','Session'],['create_inbody_measurement','inbody','Measurement']]) {
  const {request_id,...fields} = structuredClone(schemas[name].properties)
  const properties = {uuid,...fields}
  if(kind==='inbody') {
    properties.measured_at={type:'string',format:'date-time'}
    for(const field of ['weight_kg','bmi']) properties[field]={type:'number',exclusiveMinimum:0}
    for(const field of ['score','visceral_fat_level']) properties[field]={type:'integer',minimum:0}
    properties.memo={...text,maxLength:2000}
    properties.device_name={...text,maxLength:100}
  }else{
    properties.memo={...text,maxLength:4000}
    properties.condition_memo=properties.next_memo={...text,maxLength:2000}
    const exercise=properties.exercises.items.properties
    exercise.name={...text,minLength:1,maxLength:100}
    exercise.body_part={...text,maxLength:30}
    exercise.equipment={...text,maxLength:100}
    exercise.duration_seconds={...integer,minimum:1,maximum:86400}
    exercise.sets.items.required=['weight_type']
    exercise.sets.items.properties.reps={...integer,minimum:1,maximum:100000}
  }
  const required=schemas[name].required.map(k=>k==='request_id'?'uuid':k)
  types[key+'Input']=object(properties,required)
  if(kind==='inbody'){
    types[key+'Input'].anyOf=['weight_kg','skeletal_muscle_kg','body_fat_kg','body_fat_percent','bmi',
      'basal_metabolic_rate_kcal','visceral_fat_level','score','waist_hip_ratio'].map(field=>({required:[field]}))
  }
  const outputFields=structuredClone(properties)
  if(kind==='sessions'){
    const exercise=outputFields.exercises.items.properties
    for(const field of ['body_part','equipment','duration_seconds','distance_km','calories_kcal','speed_kmh','heart_rate_bpm']) exercise[field]=nullable(exercise[field])
    const set=exercise.sets.items.properties
    for(const field of ['weight_kg','reps']) set[field]=nullable(set[field])
  }
  types[key]=object({...Object.fromEntries(Object.entries(outputFields).map(([k,v])=>[k,required.includes(k)?v:nullable(v)])),
    updated_at:{type:'string',format:'date-time'}},required)
  results[kind]=page(ref(key))
}
const securitySchemes = {workoutKey:{type:'http',scheme:'bearer',description:'운동 관리의 GPT 연동에서 발급한 API 키'}}
const spec = {
  openapi:'3.1.0',info:{title:'Home 운동·인바디 API',version:'1.0.0',
    description:'Home HTTP 계약. GPT 도구의 request_id는 연결 서버가 uuid로 변환한다. 직접 호출 시 동일한 uuid로 재시도한다.'},
  servers:[{url:base}],paths:{},components:{securitySchemes,schemas:types}
}
const cards={get:[],post:[],patch:[]}
for(const [name,[method,path,title]] of Object.entries(routes)) {
  const verb=method.toUpperCase()
  const read=method==='get'
  const schema=schemas[name]
  assert(guide.split('\n').some(line=>line.includes(name)&&line.includes(verb+' /'+path+' |')))
  const route=verb+':'+new URL(base).pathname+'/'+path
  assert(allowed(route.replace('{uuid}','12345678-1234-4321-8765-123456789abc')),route)
  const data=read||path==='rules'?results[path]:object({uuid,date,totals:path.startsWith('sessions')?ref('Totals'):nullable(ref('Totals'))})
  const operation={operationId:name,summary:title,security:[{workoutKey:[]}],
    responses:{200:{description:'성공',content:{'application/json':{schema:object({success:{type:'boolean'},data,message:nullable(text)},['success','data'])}}},
      400:{description:'입력값 오류'},401:{description:'인증 키 누락 또는 불일치'},403:{description:'계정 접근 불가'}}}
  if(read){
    operation.parameters=Object.entries(schema.properties).map(([key,value])=>({
      name:key,in:'query',required:schema.required.includes(key),schema:key==='size'?{...value,maximum:100}:value
    }))
    if(path==='rules') operation.description='계정별 운동 계획 기준. 미등록이면 두 필드가 모두 null이다.'
    else if(path!=='catalog') operation.description='현지 날짜 양끝 포함 최대 366일. MCP 목록은 페이지당 최대 20건이다.'
  }else if(path==='rules'){
    const variants = [
      ['create',['after']], ['append',['updated_at','after']],
      ['replace',['updated_at','before','after']], ['remove',['updated_at','before']]
    ]
    const oneOf=variants.map(([action,fields])=>{
      const properties={action:{type:'string',const:action}}
      for(const field of fields) properties[field]=schema.properties[field]
      if(action==='remove') properties.confirm_all={type:'boolean',const:true}
      return {...object(properties,['action',...fields]),additionalProperties:false}
    })
    operation.description=tools.find(t=>t.name===name).description
    operation.requestBody={required:true,content:{'application/json':{schema:{oneOf}}}}
    operation.responses[409]={description:'최초 등록 중복 또는 버전 충돌. 재조회 후 대조'}
  }else if(method==='patch'){
    const {uuid:identifier,...properties}=schema.properties
    operation.parameters=[{name:'uuid',in:'path',required:true,schema:identifier}]
    const body={...object(properties,['updated_at']),additionalProperties:false,minProperties:2}
    operation.requestBody={required:true,content:{'application/json':{schema:body}}}
    operation.responses[404]={description:'대상 기록 없음'}
    operation.responses[409]={description:'조회 후 변경됨. 재조회 후 확인 필요'}
    operation.description=tools.find(t=>t.name===name).description+' 조회한 updated_at과 변경할 필드만 본문에 넣는다.'
  }else{
    operation.requestBody={required:true,content:{'application/json':{schema:ref(path==='sessions'?'SessionInput':'MeasurementInput')}}}
    operation.responses[409]={description:'UUID 충돌 또는 삭제된 기록'}
    operation.description=path==='sessions'?'근력은 세트 필수, 유산소는 duration_seconds 필수.':'측정 지표 한 개 이상 필요.'
  }
  const group=spec.paths['/'+path]??={}
  group[method]=operation
  cards[method].push(`<article><header><b class="${method}">${verb}</b><code>/${path}</code><strong>${title}</strong></header>
    <p>${tools.find(t=>t.name===name).description}</p><code>${name}</code></article>`)
}

const html=`<!doctype html>
<html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>운동·인바디 API | Home</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f7f8;color:#18313a;font:16px/1.65 system-ui,sans-serif;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:960px;margin:auto;padding:52px 20px}small{letter-spacing:.16em;font-weight:700;color:#126659}
h1{font-size:clamp(28px,5vw,42px);margin:8px 0}h2{margin:32px 0 12px;font-size:21px}
code{font:14px/1.6 monospace;overflow-wrap:anywhere}nav,header{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
nav{margin-top:24px}a{background:#184c46;color:white;text-decoration:none;border-radius:8px;padding:9px 15px}
a+a{background:white;color:#184c46;border:1px solid #bdd0cb}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:14px}
article{background:white;padding:20px;border-radius:12px;border:1px solid #dfe6e8}
p{color:#425962;font-size:15px}b{font:700 13px monospace;padding:5px 8px;border-radius:5px;background:#dff6ed;color:#075944}
.post{background:#e9edff;color:#35499c}.patch{background:#fff1d6;color:#864602}article>code{color:#52656d;font-size:13px}
</style>
<main><small>HOME / WORKOUT API</small><h1>운동·인바디 API</h1>
<code>${base}</code>
<p>기록 조회·등록·수정에는 인증이 필요합니다. GPT에서는 연결된 도구를 사용하세요.</p>
<nav><a href="llms.txt">GPT용 지침과 예시</a><a href="openapi.json">OpenAPI 명세</a></nav>
<h2>조회</h2><section>${cards.get.join('')}</section>
<h2>등록</h2><section>${cards.post.join('')}</section>
<p>GPT는 등록할 때 request_id를 보내고 연결 서버가 이를 UUID로 변환합니다. 재시도할 때는 같은 번호와 내용을 유지하세요.</p>
<h2>기록 수정과 규칙 편집</h2><section>${cards.patch.join('')}</section>
<p>운동·인바디 수정은 조회한 UUID와 updated_at이 필요하며 기록 삭제는 지원하지 않습니다. 규칙은 UUID 없이 편집하며 전체 삭제는 별도 확인이 필요합니다.</p>
</main></html>`
mkdirSync(output,{recursive:true})
writeFileSync(output+'/index.html',html)
writeFileSync(output+'/llms.txt',guide+'\n\n[Home 운동 HTTP 명세]('+base+'/docs/openapi.json)\n')
writeFileSync(output+'/openapi.json',JSON.stringify(spec,null,2)+'\n')
console.log('운동 API',tools.length,'개 명세 생성 완료',output)
