#!/usr/bin/env node
// 混元生3D 客户端（TC3-HMAC-SHA256 签名，无第三方依赖）。
//
//   TENCENT_SECRET_ID=... TENCENT_SECRET_KEY=... TENCENT_REGION=ap-guangzhou \
//   node tools/hunyuan3d.mjs run --prompt "深灰色针织化疗帽，贴头圆顶无帽檐" \
//        --face 6000 --pbr --out ./tmp/hunyuan-in
//
// 子命令：
//   submit  提交任务，打印 JobId
//   query   查询任务，打印状态与下载地址
//   run     submit + 轮询 + 下载到 --out
//
// 注意：每次调用都会真实计费，ResultCreditConsumed 会打印出来。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

let HOST = process.env.TENCENT_AI3D_HOST || 'ai3d.tencentcloudapi.com';
const OPENAI_BASE = process.env.HUNYUAN_OPENAI_BASE || 'https://api.ai3d.cloud.tencent.com';
const SERVICE = 'ai3d';
const VERSION = '2025-05-13';
const ACTION_SUBMIT = 'SubmitHunyuanTo3DProJob';
const ACTION_QUERY = 'QueryHunyuanTo3DProJob';

// 凭据来源优先级：--env-file > 环境变量。密钥从不打印。
function loadEnvFile(file) {
  const fs2 = fs;
  const st = fs2.statSync(file);
  if ((st.mode & 0o077) !== 0) {
    console.error(`警告: ${file} 权限过宽（建议 chmod 600）`);
  }
  const out = {};
  for (const line of fs2.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.+?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}
let cached = null;
function creds() {
  if (cached) return cached;
  const file = args['env-file'] || process.env.TENCENT_ENV_FILE;
  const fromFile = file ? loadEnvFile(file) : {};
  cached = {
    secretId: fromFile.TENCENT_SECRET_ID || process.env.TENCENT_SECRET_ID,
    secretKey: fromFile.TENCENT_SECRET_KEY || process.env.TENCENT_SECRET_KEY,
    region: fromFile.TENCENT_REGION || process.env.TENCENT_REGION || 'ap-guangzhou',
  };
  return cached;
}
const secretId = { get v() { return creds().secretId; } };
const secretKey = { get v() { return creds().secretKey; } };
const region = { get v() { return creds().region; } };

function sha256hex(s) { return crypto.createHash('sha256').update(s).digest('hex'); }
function hmac(key, s) { return crypto.createHmac('sha256', key).update(s).digest(); }

function sign(payload, action, timestamp) {
  const secretKeyV = secretKey.v;
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10);
  const contentType = 'application/json; charset=utf-8';
  const canonicalRequest = ['POST', '/', '', `content-type:${contentType}`, `host:${HOST}`, '', 'content-type;host', sha256hex(payload)].join('\n');
  const scope = `${date}/${SERVICE}/tc3_request`;
  const stringToSign = ['TC3-HMAC-SHA256', timestamp, scope, sha256hex(canonicalRequest)].join('\n');
  const kDate = hmac('TC3' + secretKeyV, date);
  const kService = hmac(kDate, SERVICE);
  const kSigning = hmac(kService, 'tc3_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');
  return {
    authorization: `TC3-HMAC-SHA256 Credential=${secretId.v}/${scope}, SignedHeaders=content-type;host, Signature=${signature}`,
    date, contentType,
  };
}

function apiKey() {
  const c = creds();
  const key = c.secretKey || '';
  if (!key.startsWith('sk-')) throw Error('OpenAI 兼容接口需要 sk- 开头的 API Key');
  return key;
}

async function openaiCall(pathname, body) {
  const res = await fetch(OPENAI_BASE + pathname, {
    method: 'POST',
    headers: { 'Authorization': apiKey(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (json.Error && json.Error.Code) throw Error(`${pathname} 失败: ${json.Error.Code} ${json.Error.Message}`);
  if (json.error) throw Error(`${pathname} 失败: ${JSON.stringify(json.error)}`);
  return json;
}

async function call(action, body) {
  if (!secretId.v || !secretKey.v) throw Error('缺少凭据：用 --env-file 或 TENCENT_SECRET_ID/TENCENT_SECRET_KEY');
  const payload = JSON.stringify(body);
  const timestamp = Math.floor(Date.now() / 1000);
  const { authorization, contentType } = sign(payload, action, timestamp);
  const res = await fetch(`https://${HOST}`, {
    method: 'POST',
    headers: {
      'Authorization': authorization,
      'Content-Type': contentType,
      'Host': HOST,
      'X-TC-Action': action,
      'X-TC-Version': VERSION,
      'X-TC-Timestamp': String(timestamp),
      'X-TC-Region': region.v,
    },
    body: payload,
  });
  const json = await res.json();
  const r = json.Response || {};
  if (r.Error) throw Error(`${action} 失败: ${r.Error.Code} ${r.Error.Message}`);
  return r;
}

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--pbr') out.pbr = true;
    else if (a === '--lowpoly') out.lowpoly = true;
    else if (a.startsWith('--')) out[a.slice(2)] = argv[++i];
    else out._.push(a);
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const cmd = args._[0];

function submitBody() {
  const body = { EnablePBR: !!args.pbr };
  if (args.prompt) body.Prompt = args.prompt;
  if (args.image) {
    const b = fs.readFileSync(args.image);
    body.ImageBase64 = b.toString('base64');
  }
  if (args.multi) {
    body.MultiViewImages = args.multi.split(',').map(spec => {
      const [view, file] = spec.split('=');
      return { ViewType: view, ImageBase64: fs.readFileSync(file).toString('base64') };
    });
  }
  if (args.face) body.FaceCount = Number(args.face);
  if (args.lowpoly) body.GenerateType = 'LowPoly';
  return body;
}

async function download(url, dir, jobId) {
  fs.mkdirSync(dir, { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw Error(`下载失败 ${res.status}`);
  const name = `${jobId}-${(url.split('/').pop() || 'asset').split('?')[0]}`;
  const file = path.join(dir, name);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

function jitterless(o) { return o; }
function useOpenAI() { return (creds().secretKey || '').startsWith('sk-'); }

async function main() {
  if (cmd === 'submit') {
    const r = useOpenAI() ? await openaiCall('/v1/ai3d/submit', submitBody()) : await call(ACTION_SUBMIT, submitBody());
    console.log(JSON.stringify(r, null, 2));
    return;
  }
  if (cmd === 'query') {
    const r = useOpenAI() ? await openaiCall('/v1/ai3d/query', { JobId: args.job }) : await call(ACTION_QUERY, { JobId: args.job });
    console.log(JSON.stringify(r, null, 2));
    return;
  }
  if (cmd === 'run') {
    const unwrap = r => (r && r.Response) ? r.Response : r;
    const sent = unwrap(useOpenAI() ? await openaiCall('/v1/ai3d/submit', submitBody()) : await call(ACTION_SUBMIT, submitBody()));
    const JobId = sent.JobId;
    if (!JobId) { console.log(JSON.stringify(sent, null, 2)); throw Error('没拿到 JobId'); }
    console.log(`提交成功 JobId=${JobId}`);
    for (let i = 0; i < 120; i++) {
      await new Promise(r => setTimeout(r, 10000));
      const q = unwrap(useOpenAI() ? await openaiCall('/v1/ai3d/query', { JobId }) : await call(ACTION_QUERY, { JobId }));
      process.stdout.write(`\r状态 ${q.Status}  已用 ${i * 10}s   `);
      if (q.Status === 'DONE') {
        console.log(`\n完成，消耗积分 ${q.ResultCreditConsumed}（${q.ResultCreditDetails}）`);
        for (const f of q.ResultFile3Ds || []) {
          console.log('保存:', await download(f.Url, args.out || './tmp/hunyuan-in', JobId));
        }
        return;
      }
      if (q.Status === 'FAIL') throw Error(`任务失败: ${q.ErrorCode} ${q.ErrorMessage}`);
    }
    throw Error('轮询超时，任务可能仍在后台，可用 query --job 复查');
  }
  console.error('用法: node tools/hunyuan3d.mjs submit|query|run ...');
  process.exit(1);
}

main().catch(e => { console.error('\n' + e.message); process.exit(1); });
