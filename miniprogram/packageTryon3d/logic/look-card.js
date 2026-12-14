// 搭配卡：把本机存下来的一条记录变成能带走的东西——缩略图、名称、调整值，
// 以及一段可以直接粘给医生或家人的文字。纯本机，不上传，不需要相册权限。
const THUMBS = require('../data/material-thumbnails');

function pad(n) {
  return String(n).padStart(2, '0');
}

function stamp(ts) {
  const d = new Date(Number(ts) || Date.now());
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function percent(scale) {
  const n = Number(scale);
  return Math.round((Number.isFinite(n) && n > 0 ? n : 1) * 100) + '%';
}

function axis(value) {
  const n = Number(value);
  return (Number.isFinite(n) ? n : 0).toFixed(2);
}

/**
 * @param {{savedAt?:number, items?:Array<{id:string,name?:string,scale?:number,offsetX?:number,offsetY?:number,offsetZ?:number}>}} record
 * @returns {{items:Array<object>, text:string, label:string, savedAtText:string}|null}
 */
function buildCard(record) {
  const list = record && Array.isArray(record.items) ? record.items.filter(i => i && i.id) : [];
  if (!list.length) return null;
  const items = list.map(i => ({
    id: i.id,
    name: i.name || i.id,
    thumb: THUMBS[i.id] || '',
    scale: percent(i.scale),
    x: axis(i.offsetX),
    y: axis(i.offsetY),
    z: axis(i.offsetZ),
  }));
  const savedAtText = stamp(record.savedAt);
  const lines = items.map(i => i.name + '｜大小 ' + i.scale + '｜左右 ' + i.x + ' 上下 ' + i.y + ' 前后 ' + i.z);
  const text = ['搭配：' + items.map(i => i.name).join(' + '), '保存时间：' + savedAtText, '']
    .concat(lines)
    .concat(['', '仅保存在本机 · 未上传'])
    .join('\n');
  return { items, text, label: items.map(i => i.name).join(' + '), savedAtText };
}

module.exports = { buildCard };
