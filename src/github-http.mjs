// GitHub-only transport for commit updater. Proxy settings never change the target host,
// TLS verification, redirects, size caps or Git object verification.
import {execFile,spawn} from "node:child_process";
import {existsSync} from "node:fs";
import {join} from "node:path";
import {lookup} from "node:dns/promises";
import {isIP,BlockList} from "node:net";
import {promisify} from "node:util";
const exec=promisify(execFile);
const HOSTS=new Set(["api.github.com","codeload.github.com"]);
const SAFE_CODE=/^[A-Z][A-Z0-9_]{1,64}$/;
const TRANSIENT=new Set(["ECONNRESET","ECONNREFUSED","ECONNABORTED","EHOSTUNREACH","ENETUNREACH","EPIPE","ETIMEDOUT","EAI_AGAIN","ENOTFOUND","UND_ERR_CONNECT_TIMEOUT","UND_ERR_SOCKET","UND_ERR_HEADERS_TIMEOUT","UND_ERR_BODY_TIMEOUT","FETCH_FAILED","TIMEOUT","CURL_5","CURL_6","CURL_7","CURL_18","CURL_28","CURL_52","CURL_55","CURL_56"]);
class GithubError extends Error{
  constructor(code,detail="",retry=false){super(detail||code);this.code=code;this.retry=retry;}
}
export function validateUpdateProxy(value,{allowCredentials=false}={}){
  if(value===undefined||value===null||value==="")return "";
  if(typeof value!=="string"||value.length>512||/[\x00-\x20\x7f]/.test(value))throw new GithubError("INVALID_PROXY","代理地址无效");
  let url;
  try{url=new URL(value);}catch{throw new GithubError("INVALID_PROXY","代理地址无效：需要 http://、https:// 或 socks5h://");}
  if(!["http:","https:","socks5:","socks5h:"].includes(url.protocol)||!url.hostname||url.search||url.hash||!["","/"].includes(url.pathname)||(!allowCredentials&&(url.username||url.password)))throw new GithubError("INVALID_PROXY","代理地址无效：仅 HTTP/HTTPS/SOCKS5，独立代理不允许用户名、密码、路径或查询参数");
  return url.href;
}
// Explicit mirror only. URL is a prefix or a single trailing /{url} template.
export function validateUpdateMirror(value){
  if(value===undefined||value===null||value==="")return "";
  if(typeof value!=="string"||value.length>512||/[^\x21-\x7e]/.test(value))throw new GithubError("INVALID_MIRROR","镜像地址无效：需要公网 HTTPS 前缀");
  const prefix=value.endsWith("/{url}")?value.slice(0,-5):value.endsWith("/")?value:value+"/";
  let u;try{u=new URL(prefix);}catch{throw new GithubError("INVALID_MIRROR","镜像地址无效");}
  const h=u.hostname;
  if(u.protocol!=="https:"||u.port||u.username||u.password||u.search||u.hash||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,62}$/.test(h)||
    isIP(h)||/^(?:localhost|.*\.(?:localhost|local|lan|internal|home|test|invalid|example|onion))$/.test(h)||
    !/^https:\/\/[a-z0-9.-]+(?:\/[A-Za-z0-9_-]+)*\/$/i.test(prefix))
    throw new GithubError("INVALID_MIRROR","镜像仅接受无凭证、无端口、无查询参数的公网 HTTPS 路径");
  return u.href+"{url}";
}
const blocked=new BlockList();
for(const [ip,bits] of [["0.0.0.0",8],["10.0.0.0",8],["100.64.0.0",10],["127.0.0.0",8],["169.254.0.0",16],["172.16.0.0",12],["192.0.0.0",24],["192.0.2.0",24],["192.88.99.0",24],["192.168.0.0",16],["198.18.0.0",15],["198.51.100.0",24],["203.0.113.0",24],["224.0.0.0",3]])blocked.addSubnet(ip,bits);
export async function resolveMirrorAddress(host,resolver=lookup){
  let timer;
  try{
    const addresses=await Promise.race([resolver(host,{all:true}),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new GithubError("MIRROR_DNS_TIMEOUT","镜像 DNS 超时")),5000);})]);
    // Use only publicly routable IPv4 to pin the actual connection, including CONNECT.
    const v4=addresses.filter(x=>x.family===4&&isIP(x.address)===4);
    if(!v4.length||v4.some(x=>blocked.check(x.address)))throw new GithubError("MIRROR_PRIVATE_ADDRESS","镜像未解析到安全公网地址");
    return v4[0].address;
  }catch(e){throw e instanceof GithubError?e:new GithubError("MIRROR_DNS_FAILED","镜像 DNS 解析失败");}
  finally{clearTimeout(timer);}
}
export function archiveMirrorUrl(raw,mirror){
  const u=validateTarget(raw,"codeload.github.com");
  if(!/^\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/zip\/[0-9a-f]{40}$/.test(u.pathname)||u.search)throw new GithubError("INVALID_MIRROR_TARGET","仅允许固定提交 ZIP 使用镜像");
  const [,owner,repo,,sha]=u.pathname.split("/");
  return validateUpdateMirror(mirror).replace("{url}","https://github.com/"+owner+"/"+repo+"/archive/"+sha+".zip");
}
function safeError(error){
  const explicit=error instanceof GithubError;
  if(explicit)return error;
  const raw=[error?.code,error?.cause?.code,...(Array.isArray(error?.cause?.errors)?error.cause.errors:[]).map(e=>e?.code)].find(code=>typeof code==="string"&&SAFE_CODE.test(code));
  const code=raw||(error?.name==="TimeoutError"||error?.name==="AbortError"?"TIMEOUT":"FETCH_FAILED");
  return new GithubError(code,"",TRANSIENT.has(code));
}
function httpError(status){
  const n=Number(status);
  const detail=n===401?"HTTP 401（身份验证失败）":n===407?"HTTP 407（代理要求验证；请检查环境代理凭证）":n===403?"HTTP 403（访问受限或 API 限流）":n===429?"HTTP 429（请求过多；稍后重试）":n>=300&&n<400?"HTTP "+n+"（拒绝重定向）":"HTTP "+n;
  return new GithubError("HTTP_"+n,detail,n>=500&&n<600);
}
function validateTarget(raw,host){
  const url=new URL(raw);
  if(!HOSTS.has(host)||url.protocol!=="https:"||url.hostname!==host||url.port||url.username||url.password||url.hash)throw new GithubError("INVALID_TARGET","不允许访问非 GitHub HTTPS 目标");
  return url;
}
async function readFetch(raw,limit,timeoutMs,fetcher){
  let result;
  try{result=await fetcher(raw,{redirect:"error",headers:{Accept:"application/vnd.github+json","User-Agent":"anonbuddy-skin"},signal:AbortSignal.timeout(timeoutMs)});}catch(error){throw safeError(error);}
  if(!result.ok)throw httpError(result.status);
  if(result.redirected)throw new GithubError("REDIRECT","拒绝重定向");
  if(Number(result.headers.get("content-length"))>limit){await result.body?.cancel().catch(()=>{});throw new GithubError("SIZE_LIMIT","响应超过大小上限");}
  if(!result.body)throw new GithubError("EMPTY_BODY","响应无内容");
  const reader=result.body.getReader(),chunks=[];let size=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit)throw new GithubError("SIZE_LIMIT","响应超过大小上限");chunks.push(Buffer.from(value));}
    return Buffer.concat(chunks);
  }catch(error){throw safeError(error);}
  finally{await reader.cancel().catch(()=>{});}
}
function systemCurlPath(platform=process.platform,env=process.env){
  const candidates=platform==="win32"?[join(env.SystemRoot||"C:\\Windows","System32","curl.exe"),join(env.SystemRoot||"C:\\Windows","Sysnative","curl.exe")]:["/usr/bin/curl","/usr/local/bin/curl"];
  return candidates.find(path=>existsSync(path))||null;
}
async function discoverWindowsProxy(host,{platform=process.platform,env=process.env}={}){
  if(platform!=="win32")return "";
  if(!HOSTS.has(host)&&!/^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(host))throw new GithubError("INVALID_TARGET");
  const ps=join(env.SystemRoot||"C:\\Windows","System32","WindowsPowerShell","v1.0","powershell.exe");
  if(!existsSync(ps))return "";
  // Fixed GitHub origin only. WinINET proxy discovery (including configured system PAC/bypass).
  // Do not write settings or report proxy URL/credentials.
  const script="$ErrorActionPreference='Stop';[Console]::OutputEncoding=[Text.Encoding]::UTF8;$u=[Uri]'https://"+host+"/';$p=[System.Net.WebRequest]::GetSystemWebProxy();if($p -and !$p.IsBypassed($u)){$x=$p.GetProxy($u);if($x -and $x.Host -ne $u.Host){$x.AbsoluteUri}}";
  try{
    const {stdout}=await exec(ps,["-NoProfile","-NonInteractive","-EncodedCommand",Buffer.from(script,"utf16le").toString("base64")],{encoding:"utf8",windowsHide:true,timeout:7000,maxBuffer:4096});
    const value=stdout.trim().replace(/^\uFEFF/,"");
    return value?validateUpdateProxy(value,{allowCredentials:true}):"";
  }catch{return "";}
}
function envHasProxy(env){
  return ["HTTPS_PROXY","https_proxy","ALL_PROXY","all_proxy","HTTP_PROXY","http_proxy"].some(key=>Boolean(env[key]));
}
function proxyEnvironment(env,proxy){
  // Explicit/system proxy applies only to this one GitHub request; avoid passing proxy credentials in argv.
  if(!proxy){
    const child={...env};
    if(!child.HTTPS_PROXY&&!child.https_proxy&&!child.ALL_PROXY&&!child.all_proxy&&(child.http_proxy||child.HTTP_PROXY)){
      child.HTTPS_PROXY=child.http_proxy||child.HTTP_PROXY;child.https_proxy=child.HTTPS_PROXY;
    }
    return child;
  }
  const child={...env};
  for(const key of ["HTTPS_PROXY","https_proxy","HTTP_PROXY","http_proxy","ALL_PROXY","all_proxy","NO_PROXY","no_proxy"])delete child[key];
  child.HTTPS_PROXY=proxy;
  child.https_proxy=proxy;
  child.NO_PROXY="";
  child.no_proxy="";
  return child;
}
export async function requestWithCurl(raw,{limit,timeoutMs,curlPath,proxy="",env=process.env,pinAddress="",pinHost=""}){
  if(!curlPath)throw new GithubError("CURL_UNAVAILABLE","系统 curl 不可用");
  const seconds=Math.max(1,Math.ceil(timeoutMs/1000));
  // -q MUST be first: ignores ~/.curlrc, which could enable redirects, proxy credentials or --insecure.
  // Never use --location, --insecure or shell. Keep official host and strict TLS verification.
  const args=["-q","--silent","--show-error","--globoff","--proto","=https","--proto-redir","=https","--max-redirs","0","--connect-timeout",String(Math.min(seconds,10)),"--max-time",String(seconds),"--max-filesize",String(limit),"--header","Accept: application/vnd.github+json","--user-agent","anonbuddy-skin","--write-out","\n%{http_code} %{http_connect}",...(pinAddress?["--connect-to",pinHost+":443:"+pinAddress+":443"]:[]),raw];
  return new Promise((resolve,reject)=>{
    const child=spawn(curlPath,args,{shell:false,windowsHide:true,stdio:["ignore","pipe","pipe"],env:proxyEnvironment(env,proxy)});
    const chunks=[];let size=0,finished=false;
    const done=(error,value)=>{if(finished)return;finished=true;clearTimeout(timer);error?reject(error):resolve(value);};
    const timer=setTimeout(()=>{child.kill();done(new GithubError("TIMEOUT","curl 请求超时",true));},timeoutMs+2000);
    child.stdout.on("data",chunk=>{
      size+=chunk.length;
      if(size>limit+8){child.kill();done(new GithubError("SIZE_LIMIT","响应超过大小上限"));return;}
      chunks.push(chunk);
    });
    // stderr may contain a URL or proxy information. Drain but never expose it.
    child.stderr.resume();
    child.on("error",error=>done(safeError(error)));
    child.on("close",code=>{
      if(finished)return;
      const bytes=Buffer.concat(chunks);
      const tail=bytes.subarray(Math.max(0,bytes.length-8)).toString("ascii");
      const match=/^\n(\d{3}) (\d{3})$/.exec(tail);
      const status=match?Number(match[1]):0,connectStatus=match?Number(match[2]):0;
      if(connectStatus>=400)return done(httpError(connectStatus));
      if(status>=300)return done(httpError(status));
      if(code!==0){
        const name="CURL_"+(Number.isInteger(code)?code:"FAILED");
        const notes={5:"代理 DNS 解析失败",6:"GitHub DNS 解析失败",7:"连接失败",28:"连接或读取超时",35:"TLS 握手失败",56:"连接被中断",60:"TLS 证书验证失败",63:"响应超过大小上限",97:"代理握手失败"};
        return done(new GithubError(name,name+(notes[code]?"（"+notes[code]+"）":""),TRANSIENT.has(name)));
      }
      if(!match||status!==200)return done(new GithubError("INVALID_HTTP","curl 响应状态不完整"));
      const body=bytes.subarray(0,bytes.length-8);
      if(body.length>limit)return done(new GithubError("SIZE_LIMIT","响应超过大小上限"));
      done(null,body);
    });
  });
}
export function createGithubClient({fetcher=fetch,proxy="",mirror="",resolver=lookup,env=process.env,platform=process.platform,discover=discoverWindowsProxy,curl=requestWithCurl,curlPath=undefined,retries=true,useHostNetwork=fetcher===fetch}={}){
  const explicit=validateUpdateProxy(proxy),mirrorTemplate=validateUpdateMirror(mirror),cache=new Map();
  const path=curlPath===undefined?systemCurlPath(platform,env):curlPath;
  // Injected test fetchers do not accidentally use the live machine's proxy/network.
  const customFetcher=!useHostNetwork;
  return async (raw,host,limit,phase="GitHub 请求")=>{
    validateTarget(raw,host);
    const useMirror=Boolean(mirrorTemplate&&host==="codeload.github.com");
    const target=useMirror?archiveMirrorUrl(raw,mirrorTemplate):raw;
    const targetHost=useMirror?new URL(target).hostname:host;
    let pinAddress="";
    if(useMirror){
      try{pinAddress=await resolveMirrorAddress(targetHost,resolver);}
      catch(error){throw new GithubError("MIRROR_REQUEST",phase+"（镜像 "+targetHost+"）："+safeError(error).message);}
    }
    const timeoutMs=host==="api.github.com"?15000:60000;
    const attempts=[];
    let selected=explicit,mode=explicit?"独立代理":"";
    if(!customFetcher&&!selected){
      if(envHasProxy(env))mode="环境代理";
      else{
        if(!cache.has(targetHost))cache.set(targetHost,await discover(targetHost,{platform,env}));
        selected=cache.get(targetHost);
        if(selected)mode="系统代理";
      }
    }
    const proxyMode=Boolean(mode);
    const steps=useMirror&&!customFetcher?[{name:"curl 镜像"+(mode?" "+mode:""),run:()=>curl(target,{limit,timeoutMs,curlPath:path,proxy:selected,env,pinAddress,pinHost:targetHost})},
      ...(retries?[{name:"curl 镜像重试",run:()=>curl(target,{limit,timeoutMs,curlPath:path,proxy:selected,env,pinAddress,pinHost:targetHost})}]:[])]:customFetcher?[{name:"Node HTTPS",run:()=>readFetch(target,limit,timeoutMs,fetcher)}]:
      proxyMode?[{name:"curl "+mode,run:()=>curl(raw,{limit,timeoutMs,curlPath:path,proxy:selected,env})},
        ...(retries?[{name:"curl "+mode+" 重试",run:()=>curl(raw,{limit,timeoutMs,curlPath:path,proxy:selected,env})}]:[])]:
      [{name:"Node HTTPS",run:()=>readFetch(raw,limit,timeoutMs,fetcher)},...(path&&retries?[{name:"curl HTTPS 回退",run:()=>curl(raw,{limit,timeoutMs,curlPath:path,env})}]:[])];
    for(const step of steps){
      try{return await step.run();}
      catch(error){
        const e=safeError(error);
        attempts.push(step.name+"："+e.message);
        // Never retry authorization, rate-limit, redirect, oversize or integrity failures.
        // For direct TLS failures a platform curl path may use the OS trust store; TLS remains enforced.
        const canFallback=!proxyMode&&step.name==="Node HTTPS"&&(/CERT|TLS|SSL/.test(e.code)||TRANSIENT.has(e.code));
        if(!e.retry&&!canFallback)break;
      }
    }
    throw new GithubError("GITHUB_REQUEST",phase+"（"+(useMirror?"镜像 ":"")+targetHost+"）："+attempts.join("；")+(proxyMode?"。检查代理地址/权限。":"。可在皮肤设置配置独立更新代理。"));
  };
}
