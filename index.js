'use strict'
const React = require('react')
const h = React.createElement
const {url,parse,compare} = require('./core')
const key = require('./package.json').name
const watchers = new Set()
let data, rows, timer, loading=false, warning='', last=[], run=0
function notify(){ for(const update of watchers) update() }

function sync(){
  const get = window.getStore
  const inputs = [data,get('const.$ships'),get('info.ships'),get('const.$shipTypes')]
  if(inputs.some((x,i)=>x!==last[i])){
    rows = compare(...inputs)
    last = inputs
    notify()
  }
  const plugin = get('plugins')?.find(p=>p.packageName===key)
  const name = rows ? '捞船提醒 ('+rows.filter(x=>x.owned===false).length+(rows.some(x=>x.owned===null)?'+?':'')+')' : '捞船提醒'
  if(plugin && plugin.name!==name){
    window.dispatch({type:'@@Plugin/changeStatus',value:{packageName:key},option:[
      {path:'name',status:name},
      {path:'displayName',status:h(React.Fragment,null,plugin.displayIcon,' ',name)}
    ]})
  }
}

function download(){
  return new Promise((resolve,reject)=>{
    const request = require('https').get(url, res=>{
      if(res.statusCode!==200){res.resume();reject(Error('HTTP '+res.statusCode));return}
      let html=''
      res.setEncoding('utf8')
      res.on('data',part=>{
        html+=part
        if(html.length>4000000) request.destroy(Error('页面过大'))
      })
      res.on('error',reject)
      res.on('end',()=>resolve(html))
    })
    const timeout=setTimeout(()=>request.destroy(Error('连接超时')),15000)
    request.on('close',()=>clearTimeout(timeout))
    request.on('error',reject)
  })
}
async function refresh(){
  if(loading) return
  const id=run
  loading=true
  warning=''
  notify()
  try{
    const next=parse(await download())
    if(id!==run) return
    data=next
    try{window.localStorage.setItem(key,JSON.stringify(data))}
    catch {warning='本次数据无法保存到缓存'}
  }catch(e){
    if(id!==run) return
    warning='更新失败，'+(data?'沿用上次数据':'暂无缓存')+' · '+e.message
  }finally{
    if(id===run){loading=false;sync();notify()}
  }
}
exports.pluginDidLoad=()=>{
  if(timer) return
  try{
    const cached=JSON.parse(window.localStorage.getItem(key))
    if(cached?.rows?.length && cached.rows.every(x=>x.no && x.name && Array.isArray(x.spots))) data=cached
  }catch{}
  timer=setInterval(sync,1000)
  sync()
  refresh()
}
exports.pluginWillUnload=()=>{
  clearInterval(timer)
  timer=null
  run++
  loading=false
  last=[]
}
exports.windowMode=false

const css=`
.drop-rem{padding:14px;overflow:auto;height:100%;box-sizing:border-box;font-size:13px;line-height:1.55}
.drop-rem header,.drop-rem nav,.drop-rem article,.drop-rem .line{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.drop-rem header{justify-content:space-between;margin-bottom:12px;font-size:16px}
.drop-rem strong{color:#13a799;font-size:22px}
.drop-rem button{font:inherit;color:inherit;background:#8882;border:0;border-radius:5px;padding:4px 9px;cursor:pointer}
.drop-rem button:hover,.drop-rem button.active{background:#107e79;color:white}
.drop-rem nav label{margin-left:auto;cursor:pointer}
.drop-rem h4{margin:18px 0 4px;border-left:3px solid #14aa99;padding-left:8px;font-size:14px}
.drop-rem article{padding:9px 0;border-bottom:1px solid #8883}
.drop-rem small,.drop-rem footer{opacity:.75;font-size:12px}
.drop-rem footer{margin-top:16px}
.drop-rem .ship{display:flex;align-items:center;gap:7px;font-weight:bold;background:transparent;padding:2px}
.drop-rem img{width:80px;height:20px;border-radius:3px}
.drop-rem .chip{padding:2px 6px;background:#8882;border-radius:4px;font-size:12px}
.drop-rem .new{background:#e4a12432;font-weight:bold}
.drop-rem .warn{color:#d68a24}
`
function open(name){require('electron').shell.openExternal('https://zh.kcwiki.cn/wiki/'+encodeURIComponent(name))}
function ship(r){
  return h('button',{className:'ship',key:r.no,onClick:()=>open(r.name),title:'查看舰娘百科'},
    r.img && h('img',{loading:'lazy',src:r.img,alt:'',onError:e=>{e.target.hidden=true}}),
    r.name,r.owned?' ✓':'')
}
function byShip(list){
  return [true,false].map(fresh=>{
    const group=list.filter(r=>r.fresh===fresh)
    return group.length ? h('section',{key:String(fresh)},
      h('h4',null,fresh?'本期新增 · '+(data.date||''):'近期统计 · '+(data.range||'')),
      group.map(r=>h('article',{key:r.no},
        ship(r),h('small',null,r.type),
        h('div',{className:'line',style:{width:'100%'}},r.spots.map(s=>
          h('span',{key:s.area+s.point,className:'chip'+(s.fresh?' new':'')},s.area+' '+s.point+(s.fresh?' NEW':''))))))) : null
  })
}
function byMap(list){
  const maps={}
  for(const r of list) for(const s of r.spots){
    const points=maps[s.area] ||= {}
    ;(points[s.point] ||= []).push(h('div',{className:'line',key:r.no},ship(r),s.fresh&&h('span',{className:'chip new'},'NEW')))
  }
  return Object.keys(maps).sort().map(area=>h('section',{key:area},
    h('h4',null,'海域 '+area+'  '+(window.getStore('const.$maps')?.[area.replace('-','')]?.api_name||'')),
    Object.entries(maps[area]).map(([p,items])=>h('article',{key:p},
      h('b',null,p+' 点'),h('div',{className:'line',style:{flex:1}},items)))))
}
exports.reactClass=function DropReminder(){
  const [,update]=React.useReducer(n=>n+1,0)
  React.useEffect(()=>{watchers.add(update);update();return ()=>watchers.delete(update)},[])
  const [map,setMap]=React.useState(false), [all,setAll]=React.useState(false)
  const missing=rows?.filter(r=>r.owned===false)
  const unknown=rows?.filter(r=>r.owned===null)
  const list=all?rows?.filter(r=>r.owned!==null):missing
  return h('div',{className:'drop-rem'},
    h('style',null,css),
    h('header',null,rows?h('b',null,'未持有 ',h('strong',null,missing.length),' 艘'):'捞船提醒',
      h('button',{disabled:loading,onClick:refresh,style:{fontSize:13}},loading?'更新中…':'刷新')),
    warning&&h('p',{className:'warn'},warning),
    h('nav',null,[false,true].map(m=>h('button',{key:String(m),className:m===map?'active':'',onClick:()=>setMap(m)},m?'按海域':'按舰娘')),
      h('label',null,h('input',{type:'checkbox',checked:all,onChange:e=>setAll(e.target.checked)}),' 显示已持有')),
    unknown?.length>0&&h('p',{className:'warn'},'未匹配，暂不计数 · '+unknown.map(x=>x.name).join('、')),
    !data?h('p',null,loading?'正在读取舰娘百科…':'请稍后重试'):
    !rows?h('p',null,'等待母港数据，请登录游戏'):
    !list.length?h('p',null,unknown.length?'已匹配的舰娘均已持有':'当前稀有掉落舰娘已全部持有'):
    map?byMap(list):byShip(list),
    h('footer',null,h('button',{onClick:()=>open('舰娘百科')},'舰娘百科 ↗'),
      data&&' 更新于 '+new Date(data.time).toLocaleString(),
      data?.range&&h('div',null,'统计区间 '+data.range+' · NEW 为本期新增点位')))
}
