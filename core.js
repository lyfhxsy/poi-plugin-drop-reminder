'use strict'
const url = 'https://zh.kcwiki.cn/wiki/' + encodeURIComponent('舰娘百科')
function parse(html) {
  const block = html.split('常规图稀有掉落').pop()
  if (block === html || !block.includes('</table>')) throw Error('找不到完整掉落表')
  let area, points, fresh = false, range, date
  const rows = new Map()
  for (const line of block.split('</table>')[0].split(/<br\s*\/?>|\r?\n/i)) {
    const text = line.replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/g,' ').trim()
    if (!text) continue
    if (text.includes('新实装')) {
      date = text.match(/\d{4}\/\d+\/\d+/)?.[0]
      fresh = true
      continue
    }
    if (text.includes('掉落统计')) { fresh = false; area = null; continue }
    if (text.includes('数据区间')) { range = text.split(/[：:]/).pop().trim(); continue }
    const map = text.replace(/\s/g,'').match(/^海域\s*(\d+-\d+)\s*([A-Z0-9/]+)$/)
    if (map) { area = map[1]; points = map[2].split('/'); continue }
    const no = Number(line.match(/KanMusu(\d+)(?:HD)?Banner/i)?.[1])
    const ship = text.match(/^([^()（）]+?)(?:\s*[(（]仅([A-Z0-9/]+)[）)])?$/)
    if (!area || !no || !ship) throw Error('无法识别掉落行 '+text.slice(0,24))
    const name = ship[1].trim()
    const img = line.match(/data-url="(https:\/\/uploads\.kcwiki\.cn\/[^"]+)"/)?.[1]
    const row = rows.get(no) || { no, name, img, spots:[] }
    if (row.name !== name) throw Error('图鉴编号冲突')
    for (const point of ship[2]?.split('/') || points) {
      if (!points.includes(point)) throw Error('点位不匹配')
      const old = row.spots.find(x=>x.area===area && x.point===point)
      if (old) old.fresh ||= fresh
      else row.spots.push({area,point,fresh})
    }
    rows.set(no,row)
  }
  if (!rows.size || (!date && !range)) throw Error('掉落表缺少数据')
  return { date, range, rows:[...rows.values()], time:Date.now() }
}

// Union all remodel edges, including reversible remodels and renamed ships.
function compare(data, master, ships, types) {
  if (!data || !master || !ships || !Object.keys(ships).length) return null
  const parent = new Map(), album = new Map()
  function root(id) {
    while (parent.has(id)) id = parent.get(id)
    return id
  }
  for (const form of Object.values(master)) {
    if (!form?.api_sortno) continue
    album.set(+form.api_sortno,form)
    const a = root(+form.api_id), b = root(+form.api_aftershipid)
    if (b && a !== b) parent.set(a,b)
  }
  if (!album.size) return null
  const owned = new Set(Object.values(ships).filter(Boolean).map(x=>root(+x.api_ship_id)))
  return data.rows.map(row=>{
    const form = album.get(row.no)
    return {...row, owned:form ? owned.has(root(+form.api_id)) : null,
      type:types?.[form?.api_stype]?.api_name, fresh:row.spots.some(x=>x.fresh)}
  })
}
module.exports = {url,parse,compare}

