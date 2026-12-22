const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
const os=require('node:os')
const assert=require('node:assert/strict')
const extensions=[path.resolve(__dirname,'../extension'),process.env.GROVE].filter(Boolean).join(',')
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function run(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'test-profile-branchclick-'))
  const ctx=await chromium.launchPersistentContext(dir,{
    executablePath:process.env.EDGE,headless:true,timeout:20000,
    args:['--headless=new','--disable-extensions-except='+extensions,'--load-extension='+extensions,'--disable-background-networking'],
    ignoreDefaultArgs:['--disable-extensions']
  })
  ctx.setDefaultTimeout(12000)
  try{
    const source=await ctx.newPage()
    async function check(locator,hash,options={button:'middle'},hidden=false){
      await locator.scrollIntoViewIfNeeded()
      await wait(220)
      const position=()=>source.evaluate(()=>[location.href,scrollX,scrollY,document.querySelector('details.verify')?.open])
      const before=await position(), start=ctx.pages().length
      const [child]=await Promise.all([ctx.waitForEvent('page'),locator.click(options)])
      if(hidden) await child.getByText('Hidden view',{exact:true}).waitFor()
      else await child.waitForURL(u=>u.hash===hash,{timeout:14000})
      await child.waitForLoadState('load')
      if(process.env.GUIDE && source.url().startsWith(pathToFileURL(process.env.GUIDE).href) && hash.startsWith('#chapter-')){
        await child.locator('#kind:visible').waitFor()
        const chapter=await child.locator('#kind').innerText()
        assert.equal(Number(chapter.match(/\d+/)[0]),Number(hash.slice(9)))
      }
      await wait(300)
      assert.deepEqual(await position(),before)
      assert.equal(ctx.pages().length,start+1)
      const worker=ctx.serviceWorkers().find(w=>w.url().endsWith('/worker.js')&&!w.url().includes('alhifcogkpodmmcdebjbmaeblnjkmgbd'))
      const active=await worker.evaluate(async()=>(await chrome.tabs.query({active:true})).map(t=>t.url))
      assert(active.includes(options.modifiers?.includes('Shift') ? child.url() : source.url()),'Unexpected active tab '+active.map(u=>u?.split('#')[1]))
      assert(!child.url().includes('#branchclick-'))
      console.log('PASS',hash || 'view without URL','source preserved')
      return child
    }
    await source.goto(pathToFileURL(path.join(__dirname,'fixture.html')).href)
    await source.locator('summary').click()
    await check(source.locator('.chip span'),'#chapter-3')
    await check(source.locator('.detailLink'),'#chapter-2',{modifiers:['Control']})
    await check(source.locator('#view'),'',{button:'middle'},true)
    await check(source.locator('a'),'#arguments')
    await check(source.locator('.detailLink'),'#chapter-2',{button:'middle',modifiers:['Shift']})
    await source.bringToFront()
    const changed=source.locator('#view')
    await changed.evaluate(el=>el.textContent='A mismatched view')
    const [mismatch]=await Promise.all([ctx.waitForEvent('page'),changed.click({button:'middle'})])
    await mismatch.waitForLoadState('load')
    await wait(4000)
    assert.equal(await mismatch.locator('#result').textContent(),'')
    console.log('PASS mismatch rejected')
    let n=ctx.pages().length
    await source.locator('form button').click({button:'middle'})
    await wait(500)
    assert.equal(ctx.pages().length,n)
    await source.locator('.detailLink').click()
    await source.waitForURL(u=>u.hash==='#chapter-2')
    assert.equal(ctx.pages().length,n)
    console.log('PASS form exclusion and ordinary click')
    if(process.env.GUIDE){
      await source.goto(pathToFileURL(process.env.GUIDE).href+'#arguments')
      await source.bringToFront()
      if(process.env.GROVE){
        const panel=await ctx.newPage()
        await panel.goto('chrome-extension://alhifcogkpodmmcdebjbmaeblnjkmgbd/panel.html')
        await source.bringToFront()
        await panel.locator('#track:enabled').click()
        await panel.locator('.row').waitFor()
        await source.bringToFront()
      }
      const summary=source.locator('details.verify>summary').first()
      if(!await summary.evaluate(s=>s.parentElement.open)) await summary.click()
      const chip=source.locator('details.verify button.chip').first()
      const two=source.locator('#step-1 > button.detailLink').first()
      await check(chip,'#chapter-3')
      await check(two,'#chapter-2')
      await check(source.locator('#step-2 > button.detailLink').first(),'#chapter-3')
      await check(source.locator('details.verify button.chip').filter({hasText:/^24\s/}).first(),'#chapter-24')
      await check(source.locator('a[href="#arguments"]').first(),'#arguments')
      if(process.env.GROVE){
        const w=ctx.serviceWorkers().find(w=>w.url().includes('alhifcogkpodmmcdebjbmaeblnjkmgbd'))
        const tree=await w.evaluate(async()=>(await chrome.storage.session.get('tree')).tree.nodes)
        assert.equal(tree.length,6)
        assert(tree.slice(1).every(x=>x.parent===tree[0].id))
        console.log('PASS TabGrove parent + 5 children')
      }
    }
  } finally {
    await ctx.close()
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
