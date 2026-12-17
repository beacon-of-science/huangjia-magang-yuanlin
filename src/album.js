// Close each connection after its transaction so other tabs can upgrade or clear storage.
function photos(mode,operation){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('smu-photo-album',1)
    let blocked=false
    request.onblocked=()=>{blocked=true;reject(new Error('Album blocked'))}
    request.onerror=()=>reject(request.error)
    request.onupgradeneeded=()=>request.result.createObjectStore('photos',{keyPath:'id',autoIncrement:true})
    request.onsuccess=()=>{
      const db=request.result
      try{
        if(blocked)return
        const tx=db.transaction('photos',mode)
        const result=operation(tx.objectStore('photos'))
        tx.oncomplete=()=>resolve(result.result)
        tx.onabort=()=>reject(tx.error||result.error)
      }catch(error){reject(error)}
      finally{db.close()}
    }
  })
}

export function savePhoto(blob,taken){
  return photos('readwrite',store=>store.add({blob,taken}))
}

export async function openAlbum({panel,cmd,close,back}){
  function goBack(){
    if(!detail.hidden){
      detail.hidden=true;grid.hidden=false;status.textContent=''
      selected.focus()
    }else (back||close)()
  }
  panel('album','Images','本机相册',`<section id="photoAlbum">
    <p role="status">正在读取相册…</p><div class="album-grid"></div>
    <div class="album-detail" hidden>
      <img alt="校园留影"><time></time>
      <div class="foot">${cmd('albumDelete','Trash2','删除')}<a id="albumDownload" class="cmd primary"><i data-i="Download"></i>下载原图</a></div>
      <div class="foot" hidden>删除这张照片？${cmd('albumCancel','','取消')}${cmd('albumConfirm','Trash2','确认删除')}</div>
    </div></section>`,goBack)
  const root=document.querySelector('#photoAlbum'),grid=root.querySelector('.album-grid'),detail=root.querySelector('.album-detail')
  const status=root.querySelector('p'),download=root.querySelector('#albumDownload'),image=detail.querySelector('img')
  const [actions,confirmation]=detail.querySelectorAll('.foot')
  const urls=new Set()
  let selected,photo
  // Both dialog dismissal and panel navigation replace the modal contents.
  const observer=new MutationObserver(()=>{
    if(root.isConnected)return
    observer.disconnect()
    for(const url of urls)URL.revokeObjectURL(url)
  })
  observer.observe(root.parentElement,{childList:true})
  function confirmDelete(show){
    actions.hidden=show;confirmation.hidden=!show
  }
  root.querySelector('#albumDelete').onclick=()=>confirmDelete(true)
  root.querySelector('#albumCancel').onclick=()=>confirmDelete(false)
  root.querySelector('#albumConfirm').onclick=async e=>{
    const button=e.currentTarget,item=selected,id=photo.id,url=download.href
    button.disabled=true
    try{
      await photos('readwrite',store=>store.delete(id))
      if(!root.isConnected)return
      item.remove();urls.delete(url);URL.revokeObjectURL(url)
      if(selected===item){
        detail.hidden=true;grid.hidden=false;image.removeAttribute('src');download.removeAttribute('href')
        status.textContent=grid.childElementCount?'照片已删除':'本机相册暂无照片'
        grid.firstElementChild?.focus()
      }
    }catch{
      if(selected===item){confirmDelete(false);status.textContent='删除失败，请稍后重试。'}
    }finally{button.disabled=false}
  }
  image.onerror=()=>{status.textContent='无法预览这张照片。'}
  try{
    const records=await photos('readonly',store=>store.getAll())
    if(!root.isConnected)return
    status.textContent=records.length?'':'本机相册暂无照片'
    for(const entry of records.reverse()){
      const url=URL.createObjectURL(entry.blob),tile=document.createElement('button'),thumb=new Image()
      urls.add(url)
      const date=new Date(entry.taken).toLocaleString('zh-CN',{hour12:false})
      thumb.alt='校园留影';thumb.loading='lazy';thumb.src=url
      tile.append(thumb,date);grid.append(tile)
      tile.onclick=()=>{
        selected=tile;photo=entry;status.textContent='';confirmDelete(false)
        image.src=url;download.href=url;download.download=`南医-${entry.taken}.jpg`
        detail.querySelector('time').textContent=date
        grid.hidden=true;detail.hidden=false;download.focus({preventScroll:true})
      }
    }
  }catch{status.textContent='无法读取本机相册，请检查浏览器的本地存储权限。'}
}
