  // Only reposition a uniquely identified, existing native permission control.
  // Never click it, alter its value, fake an approval selector or reparent React DOM.
  const PERMISSION_MARK="data-anonbuddy-permission-offset",PERMISSION_FOOTER="data-anonbuddy-permission-footer";
  const CONTROL_SELECTOR="button,[role=button],[role=combobox]";
  let permissionMoved=null,permissionTimer=0,permissionStatus="inactive",permissionObserved=[];
  const permissionControlVisible=e=>{
    const r=e.getBoundingClientRect(),s=getComputedStyle(e);
    return r.width>=10&&r.height>=10&&s.visibility!=="hidden"&&s.display!=="none"&&!e.closest("[hidden],[aria-hidden=true]");
  };
  const permissionLabel=e=>[e.getAttribute("aria-label"),e.getAttribute("title"),e.textContent?.trim()].filter(Boolean).filter(v=>v.length<=55);
  const controlKind=e=>{
    // Only recognized native action labels/classes inside the composer toolbar.
    const cls=[...e.classList,e.getAttribute("data-testid")||""].join(" ");
    const labels=permissionLabel(e);
    if(/(?:^|[-_\s])(?:permission|approval|sandbox)(?:[-_\s]|$)/i.test(cls)||labels.some(v=>/^(?:权限(?:设置|模式)?|审批(?:模式|设置)?|授权模式|帮我批准|每次询问|自动批准|自动执行|手动确认|权限[：:].{1,24}|permissions?|permission mode|approval(?: mode)?|ask before (?:running|editing)|always ask|auto approve)$/i.test(v)))return "permission";
    if(/(?:^|[-_\s])(?:plus|add|attach|attachment)(?:[-_\s]|$)/i.test(cls)||labels.some(v=>/^(?:[+＋]|添加(?:上下文|附件|文件|内容)?|上传(?:附件|文件)?|attach(?: files?)?|add(?: context| files?)?)$/i.test(v)))return "plus";
    return null;
  };
  const clearPermissionLayout=()=>{
    if(permissionMoved){
      const e=permissionMoved.el;
      if(e.getAttribute(PERMISSION_MARK)==="1"){
        e.removeAttribute(PERMISSION_MARK);e.removeAttribute(PERMISSION_FOOTER);
        e.style.removeProperty("--anonbuddy-permission-x");e.style.removeProperty("--anonbuddy-permission-y");
      }
      permissionMoved=null;
    }
  };
  const COMPACT_EDITOR="data-anonbuddy-compact-editor",COMPACT_WRAPPER="data-anonbuddy-compact-wrapper";
  let compactEditorNodes=[],composerComposing=false,compactEditorStatus="inactive";
  const clearCompactEditor=()=>{
    for(const node of compactEditorNodes){node.removeAttribute(COMPACT_EDITOR);node.removeAttribute(COMPACT_WRAPPER);}
    compactEditorNodes=[];
  };
  const compactText=editor=>editor.matches("textarea")?editor.value:editor.textContent||"";
  const compactCandidate=editor=>{
    // Inspect only whether the local draft fits, never save/export its text.
    const value=compactText(editor);
    return !composerComposing&&value.length<=100&&!/[\r\n]/.test(value)&&!editor.querySelector("img,video,canvas,[contenteditable=false]");
  };
  const applyCompactEditor=()=>{
    if(stopped||isRestorePaused()||isChildWindow||!isCodexLayout()){
      clearCompactEditor();compactEditorStatus="inactive";return;
    }
    const containers=[...document.querySelectorAll(".wb-home-route .cr-input-container")].filter(permissionControlVisible);
    const box=containers.length===1?containers[0]:null;
    if(!box){clearCompactEditor();composerComposing=false;compactEditorStatus="unavailable";return;}
    const editors=[...box.querySelectorAll('textarea,[contenteditable]:not([contenteditable="false"])')].filter(e=>permissionControlVisible(e)&&!e.parentElement?.closest('[contenteditable]:not([contenteditable="false"])'));
    if(editors.length!==1){clearCompactEditor();compactEditorStatus="unavailable";return;}
    const editor=editors[0];
    const attachmentSelector='[class*="attachment-preview" i],[class*="file-preview" i],[class*="file-chip" i],[class*="image-preview" i],[class*="upload-preview" i]';
    if(!compactCandidate(editor)||[...box.querySelectorAll(attachmentSelector)].some(permissionControlVisible)){
      clearCompactEditor();compactEditorStatus="expanded-content";return;
    }
    const nodes=[editor];
    // Only shrink editor-only wrappers; never shrink toolbar, attachments,
    // independent action buttons or ancestors containing other interactive nodes.
    for(let parent=editor.parentElement;parent&&parent!==box;parent=parent.parentElement){
      if(parent.querySelector(".cr-input-toolbar,.cr-input-footer")||
        [...parent.querySelectorAll('button,a,input,textarea,[contenteditable=true],img,video,canvas,[role=button],'+attachmentSelector)]
          .some(e=>e!==editor&&!editor.contains(e)&&permissionControlVisible(e)))break;
      nodes.push(parent);
    }
    if(nodes.length!==compactEditorNodes.length||nodes.some((el,i)=>el!==compactEditorNodes[i])){
      clearCompactEditor();
      editor.setAttribute(COMPACT_EDITOR,"1");for(const parent of nodes.slice(1))parent.setAttribute(COMPACT_WRAPPER,"1");
      compactEditorNodes=nodes;
    }
    // If one line wraps or the native editor is too tall, immediately restore
    // normal host sizing rather than clipping or covering the draft.
    if(compactText(editor).trim()&&editor.scrollHeight>editor.clientHeight+3){
      clearCompactEditor();compactEditorStatus="expanded-content";return;
    }
    compactEditorStatus="compact";
  };
  const refreshComposerPermission=()=>{
    permissionTimer=0;
    applyCompactEditor();
    if(stopped||isRestorePaused()||isChildWindow||!isCodexLayout()){
      clearPermissionLayout();observePermissionSizes([]);permissionStatus="inactive";return;
    }
    const toolbars=[...document.querySelectorAll(".wb-home-route .cr-input-toolbar")].filter(permissionControlVisible);
    if(toolbars.length!==1){clearPermissionLayout();observePermissionSizes([]);permissionStatus="toolbar-unavailable";return;}
    const toolbar=toolbars[0],controls=[...toolbar.querySelectorAll(CONTROL_SELECTOR)].filter(e=>permissionControlVisible(e)&&!e.parentElement?.closest(CONTROL_SELECTOR));
    // Real WorkBuddy 5.13 exports cr-input-footer as a sibling of the
    // input-container-wrapper; its button.cr-permission-setting is not inside
    // the toolbar. Limit the second search to that same native input box.
    const inputBox=toolbar.closest(".cr-input-box__main");
    const footerPermissions=inputBox?[...inputBox.querySelectorAll(".cr-input-footer button.cr-permission-setting")].filter(permissionControlVisible):[];
    observePermissionSizes([toolbar,...controls,...footerPermissions]);
    const plus=controls.filter(e=>controlKind(e)==="plus");
    const permissions=[...new Set([...controls.filter(e=>controlKind(e)==="permission"),...footerPermissions])];
    if(plus.length!==1||permissions.length!==1){clearPermissionLayout();permissionStatus=permissions.length>1||plus.length>1?"ambiguous":"native-control-unavailable";return;}
    const target=permissions[0],anchor=plus[0],fromFooter=footerPermissions.includes(target),current=permissionMoved;
    if(current&&(current.el!==target||current.fromFooter!==fromFooter))clearPermissionLayout();
    if(!permissionMoved&&getComputedStyle(target).translate!=="none"){permissionStatus="native-transform";return;}
    if(fromFooter&&!permissionMoved){
      // Remove only the genuine permission button from footer flow. No DOM
      // reparenting (React owns it), no action forwarding and no duplicate.
      target.setAttribute(PERMISSION_MARK,"1");target.setAttribute(PERMISSION_FOOTER,"1");
      permissionMoved={el:target,x:0,y:0,fromFooter:true};
    }
    const prior=permissionMoved?.el===target?permissionMoved:{x:0,y:0};
    const a=anchor.getBoundingClientRect(),p=target.getBoundingClientRect(),t=toolbar.getBoundingClientRect();
    const wanted={left:a.right+12,top:a.top+(a.height-p.height)/2,width:p.width,height:p.height};
    const original={left:p.left-prior.x,top:p.top-prior.y};
    const x=Math.round((wanted.left-original.left)*100)/100,y=Math.round((wanted.top-original.top)*100)/100;
    // Ignore already-native adjacent positions, and never overlap another control
    // or put a permission dropdown outside the actual toolbar hit area.
    const intersects=r=>wanted.left<r.right+3&&wanted.left+wanted.width>r.left-3&&wanted.top<r.bottom&&wanted.top+wanted.height>r.top;
    if(wanted.left+wanted.width>t.right-4||wanted.top<t.top-1||wanted.top+wanted.height>t.bottom+1||
      controls.some(e=>e!==target&&e!==anchor&&intersects(e.getBoundingClientRect()))){
      clearPermissionLayout();permissionStatus="no-safe-space";return;
    }
    if(!fromFooter&&Math.abs(x)<3&&Math.abs(y)<3){clearPermissionLayout();permissionStatus="already-adjacent";return;}
    if(!permissionMoved||permissionMoved.x!==x||permissionMoved.y!==y){
      target.style.setProperty("--anonbuddy-permission-x",x+"px");
      target.style.setProperty("--anonbuddy-permission-y",y+"px");
      target.setAttribute(PERMISSION_MARK,"1");permissionMoved={el:target,x,y,fromFooter};
    }
    const moved=target.getBoundingClientRect(),hit=document.elementFromPoint(moved.left+moved.width/2,moved.top+moved.height/2);
    if(Math.abs(moved.left-wanted.left)>2||!hit||!target.contains(hit)){
      clearPermissionLayout();permissionStatus="occluded";return;
    }
    permissionStatus="moved";
  };
  const scheduleComposerPermission=()=>{
    if(stopped||permissionTimer)return;
    permissionTimer=setTimeout(refreshComposerPermission,100);
  };
  // React re-renders native controls; re-identify them without changing their DOM.
  const composerPermissionResize=typeof ResizeObserver==="function"?new ResizeObserver(scheduleComposerPermission):null;
  const observePermissionSizes=elements=>{
    if(!composerPermissionResize||elements.length===permissionObserved.length&&elements.every((e,i)=>e===permissionObserved[i]))return;
    composerPermissionResize.disconnect();permissionObserved=elements;
    for(const e of elements)composerPermissionResize.observe(e);
  };
  const composerPermissionObserver=new MutationObserver(scheduleComposerPermission);
  composerPermissionObserver.observe(document.documentElement,{attributes:true,attributeFilter:["data-anonbuddy-skin","data-anonbuddy-layout"]});
  composerPermissionObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:["readonly","disabled","contenteditable","hidden","aria-hidden"]});
  const onComposerDraftInput=event=>{
    const editor=event.target?.closest?.('.wb-home-route .cr-input-container textarea,.wb-home-route .cr-input-container [contenteditable]:not([contenteditable="false"])');
    if(!editor)return;
    if(event.type==="compositionstart"){composerComposing=true;clearCompactEditor();}
    else if(event.type==="compositionend")composerComposing=false;
    if(composerComposing||!compactCandidate(editor)||compactText(editor).trim()&&editor.scrollHeight>editor.clientHeight+3)clearCompactEditor();
    scheduleComposerPermission();
  };
  for(const type of ["input","compositionstart","compositionend"])document.addEventListener(type,onComposerDraftInput,true);
  window.addEventListener("resize",scheduleComposerPermission);
  const disposeComposerPermission=()=>{
    clearTimeout(permissionTimer);permissionTimer=0;composerPermissionObserver.disconnect();composerPermissionResize?.disconnect();permissionObserved=[];
    window.removeEventListener("resize",scheduleComposerPermission);for(const type of ["input","compositionstart","compositionend"])document.removeEventListener(type,onComposerDraftInput,true);clearPermissionLayout();clearCompactEditor();
  };
  scheduleComposerPermission();
