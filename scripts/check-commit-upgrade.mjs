// Portable identity and commit upgrade test: synthetic Git tree + archive, no Windows process writes.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createZip} from "../packaging/zip.mjs";
import {gitBlobSha,verifiedTree,verifyArchive,runCommitUpdate} from "../src/commit-update.mjs";
import {parseGuardProcess,guardDecision,guardStatusMatches} from "../src/guard-lifecycle.mjs";
const sha="1".repeat(40),previous="2".repeat(40),repo="SodaCodeSave/anonbuddy-skin";
const marker=(commit)=>JSON.stringify({commit});
const root="C:\\old\\anonbuddy",newRoot="C:\\new\\anonbuddy";
const info={ProcessId:24204,Name:"node.exe",CommandLine:'"C:\\Node\\node.exe" "C:\\old\\anonbuddy\\scripts\\skin-guard.mjs" 9334',CreationDate:"2026-12-23"};
const identity=parseGuardProcess(info,9334,[root],()=>null);
assert(identity);assert.equal(parseGuardProcess(info,9333,[root],()=>null),null);
assert.equal(parseGuardProcess({...info,Name:"notepad.exe"},9334,[root],()=>null),null);
assert.equal(parseGuardProcess({...info,CommandLine:'node.exe C:\\other\\scripts\\wrong.mjs 9334'},9334,[root],()=>null),null);
assert.equal(parseGuardProcess(info,9334,[],()=>null),null);
assert.equal(guardDecision({identity,health:{ok:true,version:"1.0.10",root},root,version:"1.0.10",repo,commit:sha}),"replace");
const health={ok:true,pid:24204,version:"1.0.10",runningVersion:"1.0.10",root,repo,commit:sha,cdpPort:9334};
assert.equal(guardDecision({identity,health,root,version:"1.0.10",repo,commit:sha}),"reuse");
assert.equal(guardDecision({identity,health,root:newRoot,version:"1.0.10",repo,commit:sha}),"replace");
assert.equal(guardDecision({identity,health,root,version:"1.0.10",repo,commit:previous}),"replace");
assert(guardStatusMatches({health,root,version:"1.0.10",repo,commit:sha,pid:24204,port:9334}));
console.log("PASS 10 guard identity/version/path/PID checks");

const content=new Map([["package.json",Buffer.from(JSON.stringify({name:"anonbuddy-skin",version:"1.0.10"}))],["packaging/build-package.mjs",Buffer.from("// verified build")],["src/cli.mjs",Buffer.from("// verified CLI")]]);
const blobEntries=[...content].map(([path,bytes])=>({path,mode:"100644",type:"blob",sha:gitBlobSha(bytes),size:bytes.length}));
function gitTree(children){
 const ordered=[...children].sort((a,b)=>Buffer.compare(Buffer.from(a.name+(a.type==="tree"?"/":"")),Buffer.from(b.name+(b.type==="tree"?"/":""))));
 const bytes=Buffer.concat(ordered.flatMap(e=>[Buffer.from((e.type==="tree"?"40000":e.mode)+" "+e.name+"\0"),Buffer.from(e.sha,"hex")]));
 return createHash("sha1").update("tree "+bytes.length+"\0").update(bytes).digest("hex");
}
const dirs=["packaging","src"].map(path=>({path,mode:"040000",type:"tree",sha:gitTree(blobEntries.filter(e=>e.path.startsWith(path+"/")).map(e=>({...e,name:e.path.split("/").at(-1)})))}));
const rootSha=gitTree([...dirs,...blobEntries.filter(e=>!e.path.includes("/"))].map(e=>({...e,name:e.path})));
const tree={sha:rootSha,truncated:false,tree:[...dirs,...blobEntries]};
const files=verifiedTree(tree,rootSha);
const zip=createZip([...content].map(([path,data])=>({name:"repo-"+sha+"/"+path,data,date:new Date()})));
assert.equal(verifyArchive(zip,files).size,3);
assert.throws(()=>verifiedTree({...tree,truncated:true},rootSha));
assert.throws(()=>verifiedTree({...tree,tree:tree.tree.map((e,i)=>i===2?{...e,sha:previous}:e)},rootSha));
const evilZip=createZip([...content].map(([path,data])=>({name:"repo-"+sha+"/"+path,data:path==="src/cli.mjs"?Buffer.from("// corrupted CLI"):data,date:new Date()})));
assert.throws(()=>verifyArchive(evilZip,files));
const traversal=createZip([{name:"repo/../evil",data:Buffer.from("x"),date:new Date()}]);
assert.throws(()=>verifyArchive(traversal,files));
console.log("PASS 5 tree/blob verification, truncated tree, tamper and traversal checks");
const temp=mkdtempSync(join(tmpdir(),"anonbuddy-verify-"));
try{
 const install=join(temp,"old-cn");mkdirSync(install);writeFileSync(join(install,"build-info.json"),marker(previous));writeFileSync(join(install,"userdata"),"keep");
 const fetcher=async url=>{
   if(url.endsWith("/git/ref/heads/main"))return new Response(JSON.stringify({object:{type:"commit",sha}}));
   if(url.endsWith("/git/commits/"+sha))return new Response(JSON.stringify({sha,tree:{sha:rootSha}}));
   if(url.includes("/git/trees/"))return new Response(JSON.stringify(tree));
   if(url.endsWith("/zip/"+sha))return new Response(zip);
   throw new Error("Unapproved URL: "+url);
 };
 let built=0;
 const build=({source,commit,edition})=>{
   built++;assert.equal(readFileSync(join(source,"src","cli.mjs"),"utf8"),"// verified CLI");
   const out=join(source,"dist","chihayaanon-skin-"+commit+"-"+edition);mkdirSync(join(out,"scripts"),{recursive:true});
   writeFileSync(join(out,"build-info.json"),marker(commit));writeFileSync(join(out,"scripts","launch-and-skin.mjs"),"verified");writeFileSync(join(out,"一键换肤.bat"),"@echo off\r\n");
 };
 const base={root:install,repo,edition:"cn",fetcher,build};
 const check=await runCommitUpdate({...base,apply:false});assert.equal(check.stage,"available");assert.equal(built,0);
 const changed=await runCommitUpdate({...base,expectedCommit:previous});assert.equal(changed.ok,false);assert.equal(built,0);
 const fail=await runCommitUpdate({...base,fetcher:async url=>url.includes("codeload")?new Response(evilZip):fetcher(url)});
 assert.equal(fail.ok,false);assert.equal(built,0);
 const result=await runCommitUpdate({...base,expectedCommit:sha});assert(result.installed);assert.equal(result.from,previous);assert.equal(built,1);
 assert.equal(readFileSync(join(install,"userdata"),"utf8"),"keep");
 assert.equal(readFileSync(join(install,"build-info.json"),"utf8"),marker(previous));
 assert(existsSync(result.launcher));assert.equal((await runCommitUpdate({...base,root:result.path})).stage,"uptodate");
 assert((await runCommitUpdate({...base,expectedCommit:sha})).installed);
 console.log("PASS 10 pinned update, rejected changed/tampered commit, atomic install, old data and idempotence checks");
 const mirror="https://mirror.example.com/{url}",resolver=async()=>[{address:"8.8.8.8",family:4}];
 const calls=[];
 const mirrored=async url=>{calls.push(url);return url.startsWith("https://mirror.example.com/")?new Response(zip):fetcher(url)};
 const mirroredResult=await runCommitUpdate({...base,mirror,resolver,fetcher:mirrored,expectedCommit:sha});
 assert(mirroredResult.installed);assert.equal(calls.filter(x=>x.startsWith("https://api.github.com/")).length,3);
 assert.equal(calls.at(-1),"https://mirror.example.com/https://github.com/"+repo+"/archive/"+sha+".zip");
 const before=built;
 const bad=await runCommitUpdate({...base,mirror,resolver,fetcher:async url=>url.startsWith("https://mirror.example.com/")?new Response(evilZip):fetcher(url)});
 assert(!bad.ok&&bad.error.includes("镜像 ZIP 校验失败"));assert.equal(built,before);
 const redirect=await runCommitUpdate({...base,mirror,resolver,fetcher:async url=>url.startsWith("https://mirror.example.com/")?new Response("",{status:302}):fetcher(url)});
 assert(!redirect.ok&&redirect.error.includes("302"));assert.equal(built,before);
 const privateResult=await runCommitUpdate({...base,mirror,resolver:async()=>[{address:"127.0.0.1",family:4}],fetcher:mirrored});assert(!privateResult.ok);assert.equal(built,before);
 assert.equal(readFileSync(join(install,"userdata"),"utf8"),"keep");
 console.log("PASS mirror fixed ZIP success, official metadata, bad ZIP/redirect/private DNS rejected, old data preserved");

}finally{rmSync(temp,{recursive:true,force:true});}
