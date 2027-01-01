import {execFileSync} from 'node:child_process'
import {copyFileSync,readFileSync,realpathSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const [directory,option,expectedHead,...extra] = process.argv.slice(2)
if (!directory || extra.length || (option !== undefined && (option !== '--apply' || !expectedHead))) {
  throw new Error('사용법: node scripts/sync-workout-connector.mjs <Sites 체크아웃 경로> [--apply <검토한 HEAD 전체 SHA>]')
}
const source = fileURLToPath(new URL('../deploy/workout-connector/',import.meta.url))
const target = realpathSync(directory)
const git = (...args) => execFileSync('git',args,{cwd:target,encoding:'utf8'}).trim()
const read = (root,file) => readFileSync(join(root,file),'utf8').replaceAll('\r\n','\n')
const project = root => JSON.parse(read(root,'.openai/hosting.json')).project_id
if (realpathSync(git('rev-parse','--show-toplevel')) !== target ||
    !project(source) || project(source) !== project(target)) {
  throw new Error('Home 운동 기록 Sites 저장소 루트와 project_id를 확인하세요.')
}

// 배포 저장소로 전달할 파일만 지정한다. 환경 변수와 빌드 산출물은 복사하지 않는다.
const files = ['.gitignore','.openai/hosting.json','server/index.js','build.mjs','test.mjs']
const head = git('rev-parse','HEAD')
console.log('Sites HEAD',head)
const changed = files.filter(file => read(source,file) !== read(target,file))
if (!changed.length) {
  console.log('프로젝트와 Sites 소스가 일치합니다.')
} else if (!option) {
  for (const file of changed) console.log('차이 발견',file)
  process.exitCode = 1
} else {
  if (head !== expectedHead || git('status','--porcelain')) {
    throw new Error('Sites HEAD가 바뀌었거나 작업 중인 변경이 있습니다. 차이를 다시 검토하세요.')
  }
  execFileSync(process.execPath,['test.mjs'],{cwd:source,stdio:'inherit'})
  for (const file of changed) copyFileSync(join(source,file),join(target,file))
  console.log('Sites 로컬 체크아웃에 복사했습니다.',changed.join(', '))
}
