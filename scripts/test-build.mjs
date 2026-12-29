import { readFile, readdir, mkdtemp, cp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const root=resolve(dirname(fileURLToPath(import.meta.url)),".."), dist=join(root,"dist");
const names=await readdir(dist);
assert(names.includes("index.html")&&names.includes("portfolio.js"));
for(const name of names.filter(n=>/\.(?:m?js|css)$/.test(n))){
  const src=await readFile(join(root,name),"utf8"), built=await readFile(join(dist,name),"utf8");
  assert(built.length<src.length,name+" was not minified");
  assert(!built.includes("sourceMappingURL="),name+" exposes a source map");
}
assert(!names.some(n=>/\.map$/.test(n)||["node_modules","scripts","tests","package.json","package-lock.json"].includes(n)));
for(const name of ["aplikacje","cloud-simulator","demo","dsh-session-cost","mapa-aplikacji","pobierz","wiedza"])assert(names.includes(name),name);
const html=await readFile(join(dist,"index.html"),"utf8");
assert.match(html,/portfolio\.js\?v=[a-f0-9]{12}/);
const tmp=await mkdtemp(join(tmpdir(),"portfolio-built-tests-"));
try {
  for(const name of names.filter(n=>/\.(?:m?js|svg)$/.test(n)))await cp(join(dist,name),join(tmp,name));
  await cp(join(root,"tests"),join(tmp,"tests"),{recursive:true});
  const tests=(await readdir(join(tmp,"tests"))).filter(n=>/\.test\.(?:m?js)$/.test(n)).map(n=>join(tmp,"tests",n));
  const result=spawnSync(process.execPath,["--test",...tests],{stdio:"inherit"});
  assert.equal(result.status,0,"Tests must also pass against the minified production code");
}finally{await rm(tmp,{recursive:true,force:true});}
