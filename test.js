const test=require('node:test')
const assert=require('node:assert/strict')
const {parse,compare}=require('./core')
const page='常规图稀有掉落\n2026/12/27新实装<br>海域1-1 C<br><img alt="KanMusu132HDBanner.png">秋云<br>掉落统计<br>数据区间：12/28~12/29<br>海域1-1 C /D<br><img alt="KanMusu132HDBanner.png">秋云<br><img alt="KanMusu320HDBanner.png">雅努斯(仅D)</table>'
test('区分点位限制，新增与统计重复时保留新增',()=>{
  const {rows}=parse(page)
  assert.deepEqual(rows.map(r=>r.spots.map(s=>[s.point,s.fresh])),[[['C',true],['D',false]],[['D',false]]])
})
test('拒绝损坏页面',()=>{
  for(const s of ['',page.slice(0,-10),page.replace('仅D','仅Z'),page.replace('132','')]) assert.throws(()=>parse(s))
})
test('改名、可逆改造、未知编号和未登录',()=>{
  const a=parse(page)
  const master=[{api_id:1,api_sortno:132,api_aftershipid:'2'},{api_id:2,api_sortno:42,api_aftershipid:'3'},{api_id:3,api_sortno:45,api_aftershipid:'2'}]
  assert.equal(compare(a,master,{}),null)
  assert.deepEqual(compare(a,master,[{api_ship_id:3}]).map(r=>r.owned),[true,null])
})
