// Updates use immutable GitHub commit + verified Git tree/blob SHA, no Release or mirror needed.
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {existsSync,mkdtempSync,mkdirSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from "node:fs";
import {dirname,join,resolve} from "node:path";
import {readZipEntries,readZipFile} from "./zip-read.mjs";
const HEX=/^[0-9a-f]{40}$/;
const MAX=128*1024*1024;
export const gitBlobSha=bytes=>createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
function validRepo(repo){return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo);}
function safePath(path){
  return typeof path==="string"&&path.length<=1000&&!path.includes("\\")&&path.split("/").every(part=>part&&part!=="."&&part!==".."&&!/[\x00-\x1f<>:"|?*]/.test(part)&&!/[. ]$/.test(part)&&!/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(part));
}
async function get(url,host,limit,fetcher){
  const parsed=new URL(url);if(parsed.protocol!=="https:"||parsed.hostname!==host||parsed.port||parsed.username||parsed.password)throw new Error("Invalid GitHub URL");
  const res=await fetcher(url,{redirect:"error",headers:{Accept:"application/vnd.github+json","User-Agent":"anonbuddy-skin"},signal:AbortSignal.timeout(90000)});
  if(!res.ok)throw new Error("GitHub HTTP "+res.status);
  if(Number(res.headers.get("content-length"))>limit)throw new Error("Response too large");
  const reader=res.body.getReader();const chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit)throw new Error("Response exceeds size limit");chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
  return Buffer.concat(chunks);
}
async function json(url,fetcher){return JSON.parse(await get(url,"api.github.com",8*1024*1024,fetcher));}
export async function getMainCommit(repo,fetcher=fetch){
  if(!validRepo(repo))throw new Error("Invalid repository");
  const ref=await json(`https://api.github.com/repos/${repo}/git/ref/heads/main`,fetcher);
  const sha=ref.object?.sha;if(ref.object?.type!=="commit"||!HEX.test(sha||""))throw new Error("Invalid main commit");return sha;
}
export function verifiedTree(tree,expectedSha){
  if(tree.truncated||tree.sha!==expectedSha||!Array.isArray(tree.tree)||tree.tree.length>5000)throw new Error("Incomplete Git tree");
  const nodes=new Map(),cases=new Set();
  for(const item of tree.tree){
    if(!safePath(item.path)||!HEX.test(item.sha||"")||cases.has(item.path.toLowerCase())||!["100644","100755","040000"].includes(item.mode)|| (item.mode==="040000"?item.type!=="tree":item.type!=="blob"))throw new Error("Unsafe Git tree entry");
    cases.add(item.path.toLowerCase());nodes.set(item.path,item);
  }
  // Reconstruct every Git tree object, including root, to verify tree identity.
  const groups=new Map([["",[]]]);
  for(const item of nodes.values()){
    const i=item.path.lastIndexOf("/"),parent=i<0?"":item.path.slice(0,i),name=item.path.slice(i+1);
    if(!groups.has(parent))groups.set(parent,[]);
    groups.get(parent).push({...item,name});
    if(item.type==="tree"&&!groups.has(item.path))groups.set(item.path,[]);
  }
  for(const [path,children] of groups){
    if(path&&nodes.get(path)?.type!=="tree")throw new Error("Tree parent missing");
    children.sort((a,b)=>Buffer.compare(Buffer.from(a.name+(a.type==="tree"?"/":"")),Buffer.from(b.name+(b.type==="tree"?"/":""))));
    const raw=Buffer.concat(children.flatMap(item=>[Buffer.from((item.type==="tree"?"40000":item.mode)+" "+item.name+"\0"),Buffer.from(item.sha,"hex")]));
    const sha=createHash("sha1").update("tree "+raw.length+"\0").update(raw).digest("hex");
    if(sha!==(path?nodes.get(path).sha:expectedSha))throw new Error("Git tree hash mismatch");
  }
  return new Map([...nodes].filter(([,item])=>item.type==="blob"));
}
export function verifyArchive(zip,files){
  const entries=readZipEntries(zip);if(entries.length>6000)throw new Error("Too many ZIP entries");
  const content=new Map(),allPaths=new Set();let prefix=null,total=0;
  for(const entry of entries){
    const directory=entry.name.endsWith("/"),path=directory?entry.name.slice(0,-1):entry.name;
    if(!safePath(path)||allPaths.has(path.toLowerCase()))throw new Error("Unsafe or duplicate ZIP path");
    allPaths.add(path.toLowerCase());
    const [root,...parts]=path.split("/");
    if(prefix===null)prefix=root;
    if(root!==prefix)throw new Error("Multiple archive roots");
    if(directory)continue;
    const rel=parts.join("/");
    if(!safePath(rel)||!files.has(rel)||content.has(rel))throw new Error("Unexpected archive entry: "+rel);
    const item=files.get(rel);
    if(entry.uncompSize!==item.size||entry.uncompSize>32*1024*1024)throw new Error("Invalid blob size");
    total+=entry.uncompSize;if(total>MAX)throw new Error("Archive uncompressed limit exceeded");
    const bytes=readZipFile(zip,entry);
    if(gitBlobSha(bytes)!==item.sha)throw new Error("Blob hash mismatch: "+rel);
    content.set(rel,bytes);
  }
  if(content.size!==files.size)throw new Error("Archive missing Git tree blobs");
  return content;
}
function identicalDir(a,b){
  const walk=path=>{const result=[];for(const e of readdirSync(path,{withFileTypes:true})){if(e.isSymbolicLink())throw new Error("Symlink in install");const rel=e.name;if(e.isDirectory())for(const sub of walk(join(path,rel)))result.push(rel+"/"+sub);else if(e.isFile())result.push(rel);else throw new Error("Unexpected file");}return result.sort();};
  const x=walk(a),y=walk(b);return JSON.stringify(x)===JSON.stringify(y)&&x.every(file=>readFileSync(join(a,file)).equals(readFileSync(join(b,file))));
}
export function activationFingerprint(root){
  const hash=createHash("sha256");let size=0,count=0;
  const walk=(path,prefix="")=>{
    for(const item of readdirSync(path,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){
      const rel=prefix+item.name, full=join(path,item.name);
      if(!safePath(rel)||item.isSymbolicLink())throw new Error("Unsafe installed path");
      if(item.isDirectory())walk(full,rel+"/");
      else if(item.isFile()){
        const bytes=readFileSync(full);size+=bytes.length;count++;
        if(size>MAX||count>6000)throw new Error("Installed package exceeds bounds");
        hash.update(rel+"\0"+bytes.length+"\0").update(bytes);
      }else throw new Error("Unexpected installed item");
    }
  };
  walk(root);return hash.digest("hex");
}
export function readInstalledCommit(root){
  try{const commit=JSON.parse(readFileSync(join(root,"build-info.json"),"utf8")).commit;return HEX.test(commit||"")?commit:null;}catch{return null;}
}
export async function runCommitUpdate({root,repo,edition,apply=true,expectedCommit=null,log=()=>{},fetcher=fetch,build=({source,commit,edition})=>execFileSync(process.execPath,[join(source,"packaging","build-package.mjs"),"--edition",edition,"--version",commit,"--commit",commit,"--keep-stage"],{cwd:source,timeout:120000,stdio:"pipe",windowsHide:true})}){
  const from=readInstalledCommit(root);
  if(!["cn","intl"].includes(edition))return {ok:false,stage:"edition",error:"无法确定国内/国际版"};
  let stage=null,to=null;
  try{
    to=await getMainCommit(repo,fetcher);
    if(expectedCommit!==null && (!HEX.test(expectedCommit)||to!==expectedCommit))throw new Error("main 已变化，请重新检查后更新");
    if(from===to)return {ok:true,stage:"uptodate",from,to,applied:false};
    if(!apply)return {ok:true,stage:"available",from,to,applied:false};
    const commit=await json(`https://api.github.com/repos/${repo}/git/commits/${to}`,fetcher);
    if(commit.sha!==to||!HEX.test(commit.tree?.sha||""))throw new Error("Commit identity mismatch");
    const tree=await json(`https://api.github.com/repos/${repo}/git/trees/${commit.tree.sha}?recursive=1`,fetcher);
    const files=verifiedTree(tree,commit.tree.sha);
    const zip=await get(`https://codeload.github.com/${repo}/zip/${to}`,"codeload.github.com",MAX,fetcher);
    const content=verifyArchive(zip,files);
    const pkg=JSON.parse(content.get("package.json")?.toString("utf8")||"{}");
    if(pkg.name!=="anonbuddy-skin"||!content.has("packaging/build-package.mjs")||!content.has("src/cli.mjs"))throw new Error("Missing runtime/build inputs");
    // Only now may verified code from the user-selected repository be staged and built.
    const parent=dirname(resolve(root));
    stage=mkdtempSync(join(parent,".anonbuddy-update-"));
    const source=join(stage,"source");mkdirSync(source);
    for(const [path,bytes] of content){const dest=join(source,path);mkdirSync(dirname(dest),{recursive:true});writeFileSync(dest,bytes,{flag:"wx"});}
    log("Verified "+content.size+" Git blobs for "+to);
    build({source,commit:to,edition});
    const name=`chihayaanon-skin-${to}-${edition}`,built=join(source,"dist",name),target=join(parent,name);
    if(readInstalledCommit(built)!==to||!existsSync(join(built,"scripts","launch-and-skin.mjs"))||!existsSync(join(built,"一键换肤.bat")))throw new Error("Build output verification failed");
    // Atomic sibling install. Never overwrite current package or user data. Reuse only identical output.
    if(existsSync(target)){if(!identicalDir(target,built))throw new Error("Destination already exists with different files: "+target);}
    else renameSync(built,target);
    return {ok:true,stage:"installed",from,to,applied:false,installed:true,path:target,launcher:join(target,"一键换肤.bat"),fingerprint:activationFingerprint(target)};
  }catch(error){return {ok:false,stage:"commit_update",from,to,error:error.message};}
  finally{if(stage)rmSync(stage,{recursive:true,force:true});}
}
