#!/usr/bin/env node
// 零成本身份诊断：用同一组密钥分别打中国站与国际站 STS，判断密钥属于哪个账户体系。
// 用法: node tools/tencent_whoami.mjs --env-file ~/.secrets/tencent-ai3d.env
import crypto from 'node:crypto';
import fs from 'node:fs';

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const file = args['env-file'];
const env = {};
for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.+?)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}
const sid = env.TENCENT_SECRET_ID, skey = env.TENCENT_SECRET_KEY;
if (!sid || !skey) { console.error('凭据缺失'); process.exit(1); }

function sha(s) { return crypto.createHash('sha256').update(s).digest('hex'); }
function hmac(k, s) { return crypto.createHmac('sha256', k).update(s).digest(); }

async function whoami(host) {
  const ts = Math.floor(Date.now() / 1000);
  const date = new Date(ts * 1000).toISOString().slice(0, 10);
  const body = JSON.stringify({});
  const ct = 'application/json; charset=utf-8';
  const creq = ['POST', '/', '', `content-type:${ct}`, `host:${host}`, '', 'content-type;host', sha(body)].join('\n');
  const scope = `${date}/sts/tc3_request`;
  const sts = ['TC3-HMAC-SHA256', ts, scope, sha(creq)].join('\n');
  let k = hmac('TC3' + skey, date); k = hmac(k, 'sts'); k = hmac(k, 'tc3_request');
  const sig = crypto.createHmac('sha256', k).update(sts).digest('hex');
  const res = await fetch(`https://${host}`, {
    method: 'POST',
    headers: {
      Authorization: `TC3-HMAC-SHA256 Credential=${sid}/${scope}, SignedHeaders=content-type;host, Signature=${sig}`,
      'Content-Type': ct, Host: host,
      'X-TC-Action': 'GetCallerIdentity', 'X-TC-Version': '2018-08-13',
      'X-TC-Timestamp': String(ts), 'X-TC-Region': 'ap-guangzhou',
    },
    body,
  });
  const json = await res.json();
  return json.Response || {};
}

for (const host of ['sts.tencentcloudapi.com', 'sts.intl.tencentcloudapi.com']) {
  try {
    const r = await whoami(host);
    const label = r.Error ? `${r.Error.Code} ${r.Error.Message}` : `OK uid=${r.Uid} account=${r.AccountId} arn=${r.Arn || ''}`;
    console.log(`${host.padEnd(32)} ${label}`);
  } catch (e) {
    console.log(`${host.padEnd(32)} 请求失败: ${e.message}`);
  }
}
