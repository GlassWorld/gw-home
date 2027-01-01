import {mkdirSync,copyFileSync} from 'node:fs'
const dist = new URL('./dist/',import.meta.url)
for (const path of ['server','.openai']) mkdirSync(new URL(path,dist),{recursive:true})
for (const file of ['server/index.js','.openai/hosting.json']) {
  copyFileSync(new URL(file,import.meta.url),new URL(file,dist))
}
