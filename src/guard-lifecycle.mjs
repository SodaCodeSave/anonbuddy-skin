// Per-port guard ownership/identity. Never terminate a PID merely because a PID file exists.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { win32, resolve } from "node:path";
const normalized = value => win32.normalize(String(value || "")).toLowerCase();
export const sameGuardRoot = (a,b) => normalized(a) === normalized(b);
export function parseGuardProcess(info, port, knownRoots=[], readPackage=root=>{
  try {return JSON.parse(readFileSync(win32.join(root,"package.json"),"utf8"));} catch {return null;}
}) {
  if (!info || !/^node\.exe$/i.test(info.Name || "")) return null;
  // Node exe, absolute own script, and exact CDP port. Reject any extra options except theme.
  const matches = /^(?:"([^"]+)"|(\S+))\s+(?:"([^"]+)"|(\S+))\s+(\d+)(?:\s+--theme\s+(?:"[^"]+"|[\w-]+))?\s*$/i.exec(info.CommandLine || "");
  if (!matches || Number(matches[5]) !== port) return null;
  const script=matches[3]||matches[4];
  if (!win32.isAbsolute(script)||!/^\b(?:skin-guard|watch-targets)\.mjs$/i.test(win32.basename(script))||win32.basename(win32.dirname(script)).toLowerCase()!=="scripts")return null;
  const root=win32.dirname(win32.dirname(script));
  const pkg=readPackage(root);
  if (!knownRoots.some(path=>sameGuardRoot(path,root)) && !(pkg?.name==="anonbuddy-skin" && /github\.com[\/:](?:2939332182|SodaCodeSave)\/anonbuddy-skin(?:\.git)?$/i.test(pkg.repository?.url || "")))return null;
  return {root,script,pid:Number(info.ProcessId),commandLine:info.CommandLine,creationDate:String(info.CreationDate||"")};
}
const ps = script => execFileSync("powershell.exe",["-NoProfile","-NonInteractive","-EncodedCommand",Buffer.from(script,"utf16le").toString("base64")],{encoding:"utf8",timeout:15000,windowsHide:true}).trim().replace(/^\uFEFF/,"");
export function inspectWindowsProcess(pid) {
  if(!Number.isInteger(pid)||pid<=0)throw new Error("Invalid guard PID");
  const output=ps(`$ErrorActionPreference='Stop'; [Console]::OutputEncoding=[Text.Encoding]::UTF8; $p=Get-CimInstance Win32_Process -Filter 'ProcessId = ${pid}'; if($p){$p | Select-Object ProcessId,Name,CommandLine,@{N='CreationDate';E={$_.CreationDate.ToUniversalTime().ToString('o')}} | ConvertTo-Json -Compress}else{'null'}`);
  return JSON.parse(output);
}
export function stopVerifiedGuard(identity) {
  if (!identity?.creationDate || !identity?.commandLine || !Number.isInteger(identity.pid))throw new Error("Guard identity incomplete; refusing to stop");
  const q=value=>"'"+String(value).replace(/'/g,"''")+"'";
  // Recheck command line + creation timestamp immediately before stopping the identified process.
  const output=ps(`$ErrorActionPreference='Stop'; $p=Get-CimInstance Win32_Process -Filter 'ProcessId = ${identity.pid}'; if(!$p){'gone';exit}; if($p.CommandLine -cne ${q(identity.commandLine)} -or $p.CreationDate.ToUniversalTime().ToString('o') -cne ${q(identity.creationDate)}){throw 'PID identity changed; refusing to stop'};$proc=Get-Process -Id ${identity.pid} -ErrorAction Stop; if([Math]::Abs(($proc.StartTime.ToUniversalTime()-$p.CreationDate.ToUniversalTime()).TotalSeconds) -gt 1){throw 'Process creation time changed; refusing to stop'};Stop-Process -InputObject $proc -ErrorAction Stop;'stopped'`);
  if(!["stopped","gone"].includes(output))throw new Error("Guard stop not confirmed");
}
export function legacyRoots(stateRoot, port, root) {
  const roots=[resolve(root)];
  try {
    const state=JSON.parse(readFileSync(resolve(stateRoot,"autoskin-setup.json"),"utf8").replace(/^\uFEFF/,""));
    for (const item of state.installs || [state]) {
      if(Number(item.port)===port && win32.basename(item.vbs||"").toLowerCase()==="autoskin-launch.vbs" && win32.basename(win32.dirname(item.vbs)).toLowerCase()==="scripts") roots.push(win32.dirname(win32.dirname(item.vbs)));
    }
  }catch{}
  return roots;
}
export function guardDecision({identity, health, root, version, repo,commit}) {
  if (!identity) return "start";
  return health?.ok && health.pid===identity.pid && health.runningVersion===version && health.version===version && health.repo===repo && (health.commit??null)===(commit??null) && sameGuardRoot(health.root,root) && sameGuardRoot(identity.root,root) ? "reuse":"replace";
}
export const guardStatusMatches = ({health,root,version,repo,commit,pid,port})=> Boolean(health?.ok && health.pid===pid && health.cdpPort===port && health.version===version && health.runningVersion===version && health.repo===repo && (health.commit??null)===(commit??null) && sameGuardRoot(health.root,root));
