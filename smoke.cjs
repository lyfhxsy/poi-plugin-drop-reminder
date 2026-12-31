const assert=require('assert/strict'),React=require('react'),render=require('react-dom/server').renderToStaticMarkup
const master=require('../../navy-album/master.json').api_mst_ship
const p=require('./index'),plugin={packageName:require('./package.json').name}
let saved,ships={}
global.window={localStorage:{getItem:()=>saved,setItem:(k,v)=>saved=v},getStore:k=>({'const.$ships':master,'info.ships':ships,plugins:[plugin]})[k],dispatch:a=>a.option.forEach(x=>plugin[x.path]=x.status)}
const ui=()=>render(React.createElement(p.reactClass))
async function run(){
 p.pluginDidLoad()
 for(let i=0;i<90&&!saved;i++) await new Promise(r=>setTimeout(r,200))
 assert(saved,ui().slice(-320))
 const d=JSON.parse(saved)
 console.log(d.rows.length,d.range)
 assert(ui().includes('等待母港'))
 ships=[{api_ship_id:1}]
 await new Promise(r=>setTimeout(r,1100))
 console.log(plugin.name)
 assert(!ui().includes('未匹配'))
 assert(ui().includes('雅努斯'))
 ships=[...ships,{api_ship_id:+master.find(x=>x.api_sortno===132).api_aftershipid}]
 await new Promise(r=>setTimeout(r,1100))
 console.log(plugin.name)
 assert(!ui().includes('秋云'))
 p.pluginWillUnload()
 require('https').get=()=>{throw Error('offline')}
 p.pluginDidLoad()
 await new Promise(r=>setTimeout(r,30))
 assert(ui().includes('沿用上次数据'))
 console.log('cache ok')
}
run().finally(()=>p.pluginWillUnload())
