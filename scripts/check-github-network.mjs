import assert from "node:assert/strict";
import {createServer} from "node:http";
import {createGithubClient,requestWithCurl,validateUpdateProxy,validateUpdateMirror,resolveMirrorAddress,archiveMirrorUrl} from "../src/github-http.mjs";
const url="https://api.github.com/repos/SodaCodeSave/anonbuddy-skin/git/ref/heads/main";
const get=(request)=>request(url,"api.github.com",1024,"读取 main 提交");
const useHostNetwork=true,env={},platform="linux",curlPath="/usr/bin/curl";
let count=0;
function ok(name){count++;console.log("PASS",name);}
let curlCalls=0;
const nodeFailure=async()=>{throw Object.assign(new TypeError("fetch failed proxy secret user:password"),{cause:{code:"ENOTFOUND"}});};
const mockFallback=async(_url,opts)=>{curlCalls++;assert.equal(opts.proxy,undefined);return Buffer.from("ok");};
assert.equal((await get(createGithubClient({fetcher:nodeFailure,useHostNetwork,env,platform,curlPath,curl:mockFallback}))).toString(),"ok");assert.equal(curlCalls,1);ok("Node DNS 失败回退 curl");
curlCalls=0;
const allFail=createGithubClient({fetcher:nodeFailure,useHostNetwork,env,platform,curlPath,curl:async()=>{curlCalls++;throw Object.assign(new Error("secret credentials"),{code:"ECONNREFUSED"});}});
await assert.rejects(get(allFail),e=>e.message.includes("读取 main 提交（api.github.com）")&&e.message.includes("ENOTFOUND")&&e.message.includes("ECONNREFUSED")&&!e.message.includes("secret")&&!e.message.includes("password"));assert.equal(curlCalls,1);ok("阶段/目标/原因码且无凭证");
for(const code of [401,403,407,429,302]){
 curlCalls=0;
 const request=createGithubClient({fetcher:async()=>new Response("err",{status:code}),env,platform,curlPath,useHostNetwork,curl:mockFallback});
 await assert.rejects(get(request),new RegExp("HTTP "+code));assert.equal(curlCalls,0);ok("HTTP "+code+" 禁止降级/重试");
}
let directCalls=0;
const request=createGithubClient({fetcher:async()=>{directCalls++;return new Response("direct");},useHostNetwork,env,platform,curlPath,proxy:"http://127.0.0.1:7890",curl:async(_url,opts)=>{assert.equal(opts.proxy,"http://127.0.0.1:7890/");return Buffer.from("via proxy");}});
assert.equal((await get(request)).toString(),"via proxy");assert.equal(directCalls,0);ok("独立代理优先，不泄漏直连");
const system=createGithubClient({fetcher:async()=>{throw Error("should not use direct")},useHostNetwork,env,platform:"win32",curlPath,discover:async host=>{assert.equal(host,"api.github.com");return "http://127.0.0.1:7890/";},curl:async(_url,opts)=>{assert.equal(opts.proxy,"http://127.0.0.1:7890/");return Buffer.from("system");}});
assert.equal((await get(system)).toString(),"system");ok("Windows 系统代理发现模拟");
const secretEnv={HTTPS_PROXY:"http://user:password@127.0.0.1:7890"};
const inherited=createGithubClient({fetcher:nodeFailure,useHostNetwork,env:secretEnv,platform,curlPath,curl:async(_url,opts)=>{assert.equal(opts.proxy,"");assert.equal(opts.env.HTTPS_PROXY,secretEnv.HTTPS_PROXY);return Buffer.from("env");}});
assert.equal((await get(inherited)).toString(),"env");ok("继承环境代理凭证不传命令参数");
let retries=0;
const proxyFailure=createGithubClient({fetcher:nodeFailure,useHostNetwork,env,platform,curlPath,proxy:"http://127.0.0.1:7890",curl:async()=>{retries++;throw Object.assign(new Error("secret"),{code:"ETIMEDOUT"});}});
await assert.rejects(get(proxyFailure),/ETIMEDOUT/);assert.equal(retries,2);ok("代理连接瞬断有限重试，无直连绕过");
assert.throws(()=>validateUpdateProxy("http://user:pass@localhost:7890"),/不允许|无效/);
assert.throws(()=>validateUpdateProxy("file:///secret"),/无效/);
await assert.rejects(createGithubClient({fetcher:nodeFailure})("https://example.com","example.com",1024),/不允许/);
ok("拒绝代理凭证输入与非官方 URL");
const oversized=createGithubClient({fetcher:async()=>new Response("oversize",{headers:{"content-length":"999999"}})});
await assert.rejects(get(oversized),/大小上限/);ok("内容长度上限");
if(process.platform!=="win32"&&curlPath){
 const server=createServer();
 let connects=0;
 let reply=407;
 let expectedConnect="api.github.com:443";
 server.on("connect",(req,socket)=>{
  connects++;assert.equal(req.url,expectedConnect);
  if(reply===0)return; // curl times out; destroy open socket after test
  socket.end("HTTP/1.1 "+reply+" Proxy test\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
 });
 await new Promise(r=>server.listen(0,"127.0.0.1",r));
 const proxy="http://127.0.0.1:"+server.address().port;
 const socks=new Set();server.on("connection",s=>{socks.add(s);s.on("close",()=>socks.delete(s));});
 try{
  await assert.rejects(requestWithCurl(url,{limit:1024,timeoutMs:1500,curlPath,proxy,env:{...process.env}}),/HTTP 407/);
  assert.equal(connects,1);ok("真实 curl CONNECT 代理 407");
  reply=429;
  await assert.rejects(requestWithCurl(url,{limit:1024,timeoutMs:1500,curlPath,proxy,env:{...process.env}}),/HTTP 429/);
  assert.equal(connects,2);ok("真实 curl CONNECT 代理 429");
  reply=0;
  await assert.rejects(requestWithCurl(url,{limit:1024,timeoutMs:1000,curlPath,proxy,env:{...process.env}}),/CURL_28|TIMEOUT/);
  ok("真实 curl CONNECT 超时");
  expectedConnect="8.8.8.8:443";reply=407;
  await assert.rejects(requestWithCurl("https://mirror.example.com/zip",{limit:1024,timeoutMs:1500,curlPath,proxy,pinAddress:"8.8.8.8",pinHost:"mirror.example.com",env:{...process.env}}),/HTTP 407/);
  ok("镜像 CONNECT 使用固定公网地址");
 }finally{for(const s of socks)s.destroy();await new Promise(r=>server.close(r));}
}
console.log("ALL PASS",count);

const archive="https://codeload.github.com/SodaCodeSave/anonbuddy-skin/zip/"+"a".repeat(40);
assert.equal(validateUpdateMirror("https://mirror.example.com/prefix"),"https://mirror.example.com/prefix/{url}");
assert.equal(validateUpdateMirror(""),"");
for(const value of ["http://mirror.example.com","https://u:p@mirror.example.com/","https://127.0.0.1/","https://a.local/","https://mirror.example.com:444/","https://mirror.example.com/?x=1","https://mirror.example.com/../","https://mirror.example.com/{url}/bad","https://mirror.example.com/\n"])assert.throws(()=>validateUpdateMirror(value));
for(const ip of ["10.0.0.1","192.168.2.3","100.64.0.1","169.254.169.254","127.0.0.1","0.1.2.3"])await assert.rejects(resolveMirrorAddress("mirror.example.com",async()=>[{address:ip,family:4}]));
assert.throws(()=>archiveMirrorUrl("https://codeload.github.com/SodaCodeSave/anonbuddy-skin/zip/main","https://mirror.example.com/"));
const mirrorClient=createGithubClient({fetcher:nodeFailure,useHostNetwork,env,platform,curlPath,proxy:"http://127.0.0.1:7890",mirror:"https://mirror.example.com/",resolver:async()=>[{address:"8.8.8.8",family:4}],curl:async(target,opts)=>{
 assert.equal(opts.proxy,"http://127.0.0.1:7890/");assert.equal(target,"https://mirror.example.com/https://github.com/SodaCodeSave/anonbuddy-skin/archive/"+"a".repeat(40)+".zip");assert.equal(opts.pinAddress,"8.8.8.8");assert.equal(opts.pinHost,"mirror.example.com");return Buffer.from("zip");
}});
assert.equal((await mirrorClient(archive,"codeload.github.com",1024)).toString(),"zip");
console.log("PASS mirror URI, public address pinning, explicit proxy and pin retained");
