import fs from 'node:fs';
if(fs.existsSync('.env')){for(const line of fs.readFileSync('.env','utf8').split(/\r?\n/)){const m=line.match(/^([A-Z0-9_]+)=(.*)$/);if(m&&process.env[m[1]]===undefined)process.env[m[1]]=m[2].replace(/^['"]|['"]$/g,'')}}
import {buildApp} from './app.js';
const app=await buildApp();await app.listen({host:process.env.HOST||'127.0.0.1',port:Number(process.env.PORT)||8787});
console.log('D37 backend ready; provider='+ (process.env.AI_PROVIDER||'mock')+'; no image/credential logging');
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,async()=>{await app.close();process.exit(0)});
