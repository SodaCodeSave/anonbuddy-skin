// Expose only a local, validated inspection target; never evaluate commands or open arbitrary URLs.
import {spawn} from "node:child_process";
import {existsSync} from "node:fs";
import {win32} from "node:path";
const TARGET_ID=/^[A-Fa-f0-9]{32}$/;
function validPort(port){if(![9333,9334].includes(port))throw Error("DEVTOOLS_PORT：只支持本插件现有的本机调试端口 9333/9334");}
const loopback=host=>host==="127.0.0.1"||host==="localhost";
function isMainPage(target){
  if(target?.type!=="page")return false;
  let u;try{u=new URL(target.url);}catch{return false;}
  if(u.protocol!=="file:"||u.host||u.username||u.password||!/(?:^|\/)renderer\/index\.html$/i.test(u.pathname))return false;
  // Check both parsed query names (including encoded spelling) and hash-router query.
  let fragment;try{fragment=decodeURIComponent(u.hash);}catch{return false;}
  return ![...u.searchParams.keys()].some(k=>/^(windowKind|windowAppId)$/i.test(k))&&!/[?&#](?:windowKind|windowAppId)=/i.test(fragment);
}
function verifySocket(input,id,port){
  let ws;try{ws=new URL(input);}catch{return false;}
  return ws.protocol==="ws:"&&loopback(ws.hostname)&&Number(ws.port)===port&&!ws.username&&!ws.password&&!ws.search&&!ws.hash&&ws.pathname==="/devtools/page/"+id;
}
export function selectMainDevtoolsTarget(targets,port){
  validPort(port);
  if(!Array.isArray(targets)||targets.length>512)throw Error("DEVTOOLS_TARGET_LIST：调试目标列表无效");
  const pages=targets.filter(isMainPage);
  if(pages.length!==1)throw Error(pages.length?"DEVTOOLS_AMBIGUOUS：发现多个主页面，无法安全选择":"DEVTOOLS_MAIN_NOT_FOUND：未找到 WorkBuddy 主页面（请先打开主界面）");
  const item=pages[0],id=item.id;
  if(typeof id!=="string"||!TARGET_ID.test(id)||!verifySocket(item.webSocketDebuggerUrl,id,port))throw Error("DEVTOOLS_TARGET_INVALID：主页面调试地址不合法");
  const socket="127.0.0.1:"+port+"/devtools/page/"+id;
  const list="http://127.0.0.1:"+port;
  const frontend=typeof item.devtoolsFrontendUrl==="string"?item.devtoolsFrontendUrl:"";
  // Host-provided frontend is advisory: accept only exact local bundled inspector URL.
  // Never launch remote hosted frontends or pages with arbitrary query parameters.
  let parsed;try{parsed=new URL(frontend,list);}catch{}
  let frontendUrl=null;
  if(parsed&&!parsed.username&&!parsed.password&&!parsed.hash){
    const validLocal=parsed.protocol==="http:"&&loopback(parsed.hostname)&&Number(parsed.port)===port&&["/devtools/inspector.html","/devtools/devtools.html"].includes(parsed.pathname);
    const validBundled=parsed.protocol==="devtools:"&&parsed.hostname==="devtools"&&!parsed.port&&["/bundled/inspector.html","/bundled/devtools_app.html"].includes(parsed.pathname);
    const keys=[...parsed.searchParams.keys()];
    // Some CDP frontends include a few harmless built-in flags; drop them when rebuilding.
    if((validLocal||validBundled)&&keys.filter(k=>k==="ws").length===1&&keys.every(k=>["ws","remoteBase","can_dock","panel","experiments"].includes(k))&&verifySocket("ws://"+parsed.searchParams.get("ws"),id,port)){
      frontendUrl=(validLocal?list+parsed.pathname:"devtools://devtools"+parsed.pathname)+"?ws="+socket;
    }
  }
  return {id,port,frontendUrl,listUrl:list,debugAddress:"127.0.0.1:"+port};
}
export async function discoverMainDevtools(port,{fetcher=fetch}={}){
  validPort(port);
  const res=await fetcher("http://127.0.0.1:"+port+"/json/list",{redirect:"error",signal:AbortSignal.timeout(3000)});
  if(!res.ok||res.redirected||Number(res.headers.get("content-length"))>1024*1024)throw Error("DEVTOOLS_DISCOVERY_HTTP：无法读取本机调试目标");
  const reader=res.body?.getReader(),chunks=[];let size=0;
  if(!reader)throw Error("DEVTOOLS_DISCOVERY_BODY：调试目标列表为空");
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1024*1024)throw Error("DEVTOOLS_DISCOVERY_SIZE：调试目标列表过大");chunks.push(Buffer.from(value));}}
  finally{await reader.cancel().catch(()=>{});}
  const targets=JSON.parse(Buffer.concat(chunks).toString("utf8"));
  return selectMainDevtoolsTarget(targets,port);
}
function browserCandidates(env){
  const roots=[env.ProgramFiles,env["ProgramFiles(x86)"],env.LOCALAPPDATA].filter(root=>typeof root==="string"&&win32.isAbsolute(root));
  const list=[];
  for(const root of roots){list.push({name:"Chrome",path:win32.join(root,"Google","Chrome","Application","chrome.exe"),inspect:"chrome://inspect/#devices"},{name:"Edge",path:win32.join(root,"Microsoft","Edge","Application","msedge.exe"),inspect:"edge://inspect/#devices"});}
  return list;
}
function launchBrowser(exe,url){
  return new Promise((resolve,reject)=>{
    const child=spawn(exe,["--new-window",url],{shell:false,detached:true,windowsHide:true,stdio:"ignore"});
    child.once("error",reject);child.once("spawn",()=>{child.unref();resolve();});
  });
}
export async function requestMainDevtools(port,{platform=process.platform,env=process.env,exists=existsSync,launch=launchBrowser,fetcher=fetch}={}){
  const target=await discoverMainDevtools(port,{fetcher});
  const result={...target,stage:"manual",inspectUrl:"chrome://inspect/#devices",browser:null};
  const browser=platform==="win32"?browserCandidates(env).find(c=>exists(c.path)):null;
  if(!browser)return result;
  result.browser=browser.name;result.inspectUrl=browser.inspect;
  let openUrl=target.frontendUrl;
  // Bundled devtools:// is browser-version-specific; use browser inspect if the host
  // doesn't expose a local HTTP frontend. This avoids claiming a console is open.
  if(openUrl?.startsWith("http:")){
    try{
      const check=await fetcher(openUrl,{method:"GET",redirect:"error",signal:AbortSignal.timeout(2500)});
      if(!check.ok||check.redirected||!/^text\/html(?:;|$)/i.test(check.headers.get("content-type")||""))openUrl=null;
      await check.body?.cancel().catch(()=>{});
    }catch{openUrl=null;}
  }else openUrl=null;
  try{await launch(browser.path,openUrl||browser.inspect);result.stage=openUrl?"frontend_requested":"inspect_requested";}
  catch{result.stage="manual";}
  return result;
}
