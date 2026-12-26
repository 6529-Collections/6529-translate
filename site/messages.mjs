import assert from "node:assert/strict";
import { json } from "./data.mjs";

const catalogs = ["sitewide","artwork-share","header-search","page-share"];
const read = (name, tag) => name==="translate" ? json("site/strings/"+(tag==="en-GB"?"en-US":tag)+".json") : json("catalogs/"+ name +"/" + tag + ".json");

// Only flag strings known to be reusable. A short label alone does not
// establish that the underlying action has the same meaning elsewhere.
function group(key) {
  return /^(common\.|dateControls\.|dateCountdown\.|displayTimeZone\.|globalError\.|headerShare\.)/.test(key) ? "sharedUI" : "siteUI";
}

export function library() {
  const records = catalogs.flatMap(name => Object.entries(read(name,"en-US")).map(([key,value])=>[name,key,value,group(key)]));
  const siteCount=records.length;
  for (const [key,value] of Object.entries(read("translate","en-US")))records.push(["translate",key,value,"translateKeys"]);
  const ids = new Set(records.map(([name,key])=>name+":"+key));
  assert.equal(ids.size,records.length);
  const counts = {sharedUI:0,siteUI:0,websiteKeys:siteCount,translateKeys:0};
  for (const row of records) counts[row[3]]++;
  function values(tag) {
    if(tag==="en-US") return records;
    const messages = Object.fromEntries([...catalogs,'translate'].map(name=>[name,read(name,tag)]));
    return records.map(([name,key,english])=>{
      const value = messages[name][key] ?? (tag==="en-GB" ? english : undefined);
      assert(typeof value==="string" && value.trim(),name+"/"+tag+"/"+key);
      return value;
    });
  }
  return {counts, values};
}
