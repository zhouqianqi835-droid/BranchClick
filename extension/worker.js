const {tabs,runtime,storage,contextMenus} = chrome
const key = token => 'branch-' + token
const local = url => typeof url === 'string' && url.startsWith('file:///')

runtime.onInstalled.addListener(() => {
  contextMenus.removeAll(() => {
    contextMenus.create({
      id:'branch', title:'Open button in new tab with BranchClick',
      contexts:['page','selection','image','link'], documentUrlPatterns:['file:///*']
    })
  })
})

async function prepare(tab, url, target) {
  if (!local(url) || !target?.path?.length || !Number.isInteger(tab?.id)) throw Error('Select a navigation button in a local file.')
  const token = crypto.randomUUID()
  const job = {url,target,source:tab.id,expires:Date.now()+30000}
  const old=await storage.session.get(null)
  const stale=Object.keys(old).filter(k=>old[k].expires<Date.now())
  if(stale.length) await storage.session.remove(stale)
  await storage.session.set({[key(token)]:job})
  return token
}

const locks=new Set()
async function take(sender,token,url) {
  const id=key(token)
  if (locks.has(id)) return null
  locks.add(id)
  try {
    const job=(await storage.session.get(id))[id]
    if (!job) return null
    if (job.url!==url || sender.url.split('#')[0]!==url.split('#')[0] || sender.tab.id===job.source) return null
    await storage.session.remove(id)
    if (Date.now()>job.expires) return null
    return job.target
  } finally { locks.delete(id) }
}

runtime.onMessage.addListener((m,sender,reply)=>{
  if (sender.id!==runtime.id || !sender.tab || sender.frameId!==0 || !local(sender.url)) return
  let task
  if(m.type==='branch') task=prepare(sender.tab,m.url,m.target)
  else if(m.type==='ready') task=take(sender,m.token,m.url)
  else return
  task.then(value=>reply({value}),e=>reply({error:e.message}))
  return true
})
contextMenus.onClicked.addListener(async(info,tab)=>{
  if(info.menuItemId!=='branch' || !local(info.pageUrl) || info.frameId>0) return
  await tabs.sendMessage(tab.id,{type:'menu'},{frameId:0}).catch(()=>{})
})
