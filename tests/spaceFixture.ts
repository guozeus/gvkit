import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

export async function loadSpace(dir:string) {
 const shim=join(dir,'obsidian.js');
 await writeFile(shim,`
 export function setIcon(node,name){node.dataset.icon=name}
 export class Menu {
  rows=[];
  addSeparator(){return this}
  addItem(fn){
   const row={setTitle(x){this.title=x;return this},setIcon(x){this.icon=x;return this},
    setDisabled(x){this.disabled=x;return this},onClick(x){this.run=x;return this}};
   fn(row);this.rows.push(row);return this;
  }
  showAtMouseEvent(e){e.currentTarget.ownerDocument.menu=this.rows}
 }`);
 const outfile=join(dir,'space.mjs');
 await build({entryPoints:['src/directorSpace.ts'],outfile,bundle:true,platform:'node',format:'esm',alias:{obsidian:shim}});
 return import(pathToFileURL(outfile).href);
}

export function controls(panel:any){
 const root=panel.root;
 const click=(name:string,scope=root)=>{
  const b=[...scope.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')===name||b.textContent===name);
  assert.ok(b,'找到 '+name);assert.equal(b.disabled,false,name);b.click();return b;
 };
 const menu=(name:string,more=false)=>{
  click(more?'空间更多':'空间筛选');
  const result=root.ownerDocument.menu.find((r:any)=>r.title.replace(/^✓ /,'').split(' (')[0]===name);
  assert.ok(result,name);return result;
 };
 const choose=(name:string)=>{const choice=menu(name);assert.ok(!choice.disabled);choice.run();};
 const open=(id:string)=>{
  const b=root.querySelector('.gvkit-space-list [data-space-id="'+id+'"] .gvkit-space-main');
  assert.ok(b,'找到 '+id);b.click();
 };
 const query=(value:string)=>{
  const input=root.querySelector('.gvkit-space-search');input.value=value;
  input.dispatchEvent(new root.ownerDocument.defaultView.Event('input'));
 };
 return {click,menu,choose,open,query};
}
