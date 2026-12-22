const state=document.querySelector('#state')
async function status(){
  if (!await chrome.extension.isAllowedFileSchemeAccess()){
    state.textContent='In Extensions → BranchClick → Details, turn on Allow access to file URLs. Reload the HTML file.'
    return
  }
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
  if(!tab?.url?.startsWith('file:///')){
    state.textContent='File access enabled. Open a local HTML file to start.'
    return
  }
  state.className='good'
  state.textContent='File access enabled. If you just installed BranchClick, refresh this tab once.'
}
status()
