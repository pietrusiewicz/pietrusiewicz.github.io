import { readdir, readFile, writeFile, mkdir, cp, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";

// Copy the public site, not the repository, and keep classic script/module boundaries.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, "dist");
const publicDirs = ["aplikacje", "cloud-simulator", "demo", "dsh-session-cost", "mapa-aplikacji", "pobierz", "wiedza"];
const scriptNames = new Set(["portfolio.js", "water-engine.js", "daylight.js", "tech2048.js", "reed-engine.mjs", "bird-engine.mjs", "camera-controller.mjs", "lake-scene.mjs", "reflection-engine.mjs", "lake-map.mjs"]);
const publicFiles = (await readdir(root,{withFileTypes:true}))
  .filter(e => e.isFile() && (/\.(?:html|svg|jpe?g|png|webp|ico|css|m?js)$/i.test(e.name) || e.name === ".nojekyll" || e.name === "CNAME"))
  .map(e => e.name).sort();
for(const name of [...scriptNames,"index.html","portfolio.css"]){
  if(!publicFiles.includes(name)) throw new Error("Missing required site file: "+name);
}
const hash=createHash("sha256");
for(const name of publicFiles){
  hash.update(name).update(await readFile(join(root,name)));
}
const version=hash.digest("hex").slice(0,12);
function versionLocalAssets(source){
  // Existing HTML and import links all use same-directory relative filenames.
  return source.replace(/(["'])(\.\/)?([\w-]+\.(?:m?js|css))(?:\?v=[\w.-]+)?\1/g,(match,quote,prefix="",name)=>{
    if(!scriptNames.has(name)&&name!=="portfolio.css")return match;
    return quote+prefix+name+"?v="+version+quote;
  });
}
await rm(output,{recursive:true,force:true});
await mkdir(output,{recursive:true});
let original=0, compressed=0;
for(const name of publicFiles){
  const filename=join(root,name), target=join(output,name), ext=extname(name);
  if(scriptNames.has(name)||ext===".css"){
    const input=await readFile(filename,"utf8");
    const result=await transform(versionLocalAssets(input),{
      loader:ext===".css"?"css":"js",sourcefile:name,
      minify:true,sourcemap:false,legalComments:"inline",target:"es2020"
    });
    original+=Buffer.byteLength(input); compressed+=Buffer.byteLength(result.code);
    await writeFile(target,result.code);
  }else if(ext===".html"){
    await writeFile(target,versionLocalAssets(await readFile(filename,"utf8")));
  }else await cp(filename,target);
}
for(const dir of publicDirs) await cp(join(root,dir),join(output,dir),{recursive:true});
console.log("Production build "+version+": JS/CSS "+original+" → "+compressed+" B ("+Math.round((1-compressed/original)*100)+"% smaller).");
