(() => {
  const controls='button,[role="button"],[role="link"],input[type="button"],[onclick],[data-href],[data-url],a'
  const excluded='input:not([type="button"]),select,textarea,[contenteditable]:not([contenteditable="false"]),[inert],:disabled,[aria-disabled="true"],[download]'
  const dangerous=/^(?:delete|remove|erase|clear all|send|submit|pay|buy|purchase|order|confirm|save|upload|download|log out|sign out|reset)\b/i
  const normalize=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,180)
  const name=el=>normalize(el.getAttribute('aria-label')||el.textContent||el.getAttribute('title')||el.getAttribute('value'))
  let pointer, menu, message

  function notice(text) {
    message?.remove()
    const host=message=document.createElement('div')
    host.style.cssText='position:fixed!important;bottom:22px!important;left:22px!important;z-index:2147483647!important;pointer-events:none!important'
    const box=document.createElement('div')
    box.style.cssText='font:14px/1.5 system-ui;color:#fff;background:#24284a;padding:12px 18px;max-width:350px;border-radius:10px;box-shadow:0 2px 12px #0003'
    box.setAttribute('role','status')
    box.textContent='BranchClick · '+text
    host.attachShadow({mode:'closed'}).append(box)
    document.documentElement.append(host)
    setTimeout(()=>host.remove(),6000)
  }

  function select(el) {
    if (!(el instanceof Element) || el.closest(excluded)) return null
    const a=el.closest('a[href]')
    const href=a?.getAttribute('href')?.trim()
    // Native anchors, including #arguments, keep the browser's own new-tab behavior.
    if(href && href!=='#' && !/^javascript:/i.test(href)) return null
    const item=el.closest(controls)
    if(!(item instanceof HTMLElement) || item.closest(excluded)) return null
    if(item.matches('button') && (item.type==='reset'||(item.form && item.type==='submit'))) return null
    if(dangerous.test(name(item))) return null
    return item
  }

  function describe(item) {
    const path=[]
    for(let el=item;el && el!==document.documentElement;el=el.parentElement){
      if(el.id && document.getElementById(el.id)===el) {
        path.unshift({id:el.id,tag:el.tagName})
        break
      }
      const parent=el.parentElement
      if(!parent) return null
      path.unshift({tag:el.tagName,index:Array.prototype.indexOf.call(parent.children,el)})
    }
    return {path, label:name(item), role:item.getAttribute('role'),cls:item.getAttribute('class')}
  }

  function locate(target){
    let item=document.documentElement
    for(const step of target.path){
      item=step.id ? document.getElementById(step.id) : item?.children[step.index]
      if(!item || item.tagName!==step.tag) return null
    }
    if(name(item)!==target.label || item.getAttribute('role')!==target.role ||
       item.getAttribute('class')!==target.cls || select(item)!==item) return null
    return item
  }

  async function open(item,active) {
    if(!item?.isConnected || select(item)!==item) return notice('Choose a navigation button. Real links already have a browser menu.')
    try {
      const url=location.href
      const r=await chrome.runtime.sendMessage({type:'branch',target:describe(item),url})
      if(r?.error) throw Error(r.error)
      if(!r?.value || url!==location.href) throw Error('The page changed. Try again.')
      // Page-initiated navigation lets the browser report the source to tab trees.
      const a=document.createElement('a')
      a.href=url.split('#')[0]+'#branchclick-'+r.value+':'+location.hash
      a.target='_blank'
      a.rel='noopener'
      a.dispatchEvent(new MouseEvent('click',{view:window,ctrlKey:true,shiftKey:active,cancelable:true}))
    } catch (e) {notice(e.message || 'Reload this file and try again.')}
  }

  const stop=e=>{e.preventDefault();e.stopImmediatePropagation()}
  window.addEventListener('pointerdown',e=>{
    if(!e.isTrusted || !(e.button===1 || (e.button===0 && (e.ctrlKey||e.metaKey)))) return
    const item=select(e.target)
    if(!item) return
    pointer={item,x:e.clientX,y:e.clientY,button:e.button,id:e.pointerId,active:e.shiftKey,at:Date.now()}
    stop(e)
  },true)
  window.addEventListener('pointercancel',()=>{pointer=null},true)
  window.addEventListener('pointerup',e=>{
    if(!e.isTrusted || !pointer || e.pointerId!==pointer.id || e.button!==pointer.button) return
    const p=pointer
    pointer=null
    stop(e)
    if(select(e.target)===p.item && Math.hypot(e.clientX-p.x,e.clientY-p.y)<9 && Date.now()-p.at<5000) open(p.item,p.active)
  },true)
  for (const type of ['auxclick','click']) window.addEventListener(type,e=>{
    if(e.isTrusted && (e.button===1 || (e.button===0 && (e.ctrlKey||e.metaKey))) && select(e.target)) stop(e)
  },true)
  window.addEventListener('contextmenu',e=>{
    if(e.isTrusted) menu={item:select(e.target),at:Date.now()}
  },true)

  function check(target){
    if(!target) return notice('This request expired. No click was sent.')
    let attempts=0
    function replay(){
      const item=locate(target)
      if(!item){
        if(++attempts<14) return setTimeout(replay,250)
        return notice('The button did not match after loading. No click was sent. Your starting tab is unchanged.')
      }
      for(let el=item.parentElement;el;el=el.parentElement) {
        if(el instanceof HTMLDetailsElement) el.open=true
      }
      if(!item.getClientRects().length || getComputedStyle(item).visibility!=='visible') return notice('The button is hidden in this copy. No click was sent.')
      const title=document.title
      item.click()
      if(target.label && document.title===title) document.title=target.label.slice(0,72)+' · '+title
    }
    replay()
  }
  chrome.runtime.onMessage.addListener(m=>{
    if(m.type==='menu') open(menu && Date.now()-menu.at<120000 ? menu.item : null,false)
  })
  // Restore the original route synchronously, before the local app reads it.
  const marker=location.hash.match(/^#branchclick-([a-f0-9-]{36}):(#.*)?$/)
  if(marker){
    const url=location.href.split('#')[0]+(marker[2]||'')
    history.replaceState(history.state,'',url)
    const job=chrome.runtime.sendMessage({type:'ready',token:marker[1],url}).catch(()=>null)
    window.addEventListener('load',async()=>check((await job)?.value),{once:true})
  }
})()
