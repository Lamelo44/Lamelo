const KEY = 'fmx-infinite-v1';
export const PAINTS = [0xff5b35, 0xd7f25e, 0x42c7ee, 0xf2f0e8];
export function loadProfile(){
  try { return {best:Number(localStorage.getItem(KEY+':best')||0),bestCombo:Number(localStorage.getItem(KEY+':combo')||0),paint:Number(localStorage.getItem(KEY+':paint')||0)}; }
  catch { return {best:0,bestCombo:0,paint:0}; }
}
export function savePaint(index){try{localStorage.setItem(KEY+':paint',String(index));}catch{}}
export function saveRun(score,combo){
  const old=loadProfile();const best=Math.max(old.best,Math.floor(score));const bestCombo=Math.max(old.bestCombo,combo);
  try{localStorage.setItem(KEY+':best',String(best));localStorage.setItem(KEY+':combo',String(bestCombo));}catch{}
  return {best,bestCombo,isRecord:best>old.best};
}
