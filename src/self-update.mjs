// Compatibility helpers for the guard. Updates themselves are commit-based (commit-update.mjs).
import {readFileSync} from "node:fs";
import {join,resolve,sep} from "node:path";
export const EDITION_BY_PORT={9333:"intl",9334:"cn"};
export function editionFromPort(port){return EDITION_BY_PORT[Number(port)]||"";}
export function detectEdition(root){
  const name=resolve(root).split(sep).pop()||"";
  return /-cn$/i.test(name)?"cn":/-intl$/i.test(name)?"intl":"";
}
export function installedVersion(root){
  try{return String(JSON.parse(readFileSync(join(root,"package.json"),"utf8")).version||"");}
  catch{return "";}
}
