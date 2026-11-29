import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { Window } from 'happy-dom';

test('publishing distinguishes invalid, document-only and exact DingTalk links', async () => {
    const window = new Window();
    const document = window.document;
    const proto: any = window.HTMLElement.prototype;
    proto.addClass = function(c: string) { this.classList.add(c); };
    proto.empty = function() { this.replaceChildren(); };
    proto.setText = function(text: string) { this.textContent=text; };
    proto.createEl = function(tag: string, o: any={}) {
        const e: any=document.createElement(tag);
        if(o.text) e.textContent=o.text;
        for(const key of ['type','value','placeholder','href']) if(o[key]!==undefined) e[key]=o[key];
        if(o.attr) for(const [key,value] of Object.entries(o.attr)) e.setAttribute(key,String(value));
        this.append(e); return e;
    };
    const mock = `
        export class Modal {
            constructor(){this.contentEl=globalThis.sheetHost.document.createElement('div')}
            setTitle(){} open(){globalThis.sheetHost.document.body.append(this.contentEl)}
            close(){this.contentEl.remove();this.onClose?.()}
        }
    `;
    const { outputFiles }=await build({entryPoints:['src/dingtalkSheet.ts'],bundle:true,write:false,
        format:'esm',platform:'node',plugins:[{name:'obsidian',setup(b){
            b.onResolve({filter:/^obsidian$/},()=>({path:'shim',namespace:'test'}));
            b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:mock}));
        }}]});
    const g=globalThis as any;
    g.sheetHost=window;
    g.window=window;
    const { DingTalkSheets }=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
    const saved: any[]=[];
    const items=[{id:'r',title:'根',parent:null}];
    const store={items,sheetSourceReady:()=>true,load:async()=>{},
        setSheetPublication:async(...args:any[])=>{saved.push(args);}};
    const ui=new DingTalkSheets({app:{}},store);
    const btn=(name:string)=>[...document.querySelectorAll('button')].find(b=>b.textContent===name) as any;
    try {
        ui.open({root:'r',current:()=>true});
        const input=document.querySelector('input')!;
        input.value='https://example.com/not-dingtalk';
        await btn('确定').onclick();
        assert.match(document.body.textContent,/这不是有效的钉钉文档链接/);
        input.value='https://alidocs.dingtalk.com/i/nodes/'+'a'.repeat(32);
        await btn('确定').onclick();
        assert.match(document.body.textContent,/这个链接只指向整个文档，未指定要同步的表格页签/);
        assert.match(document.body.textContent,/打开要同步的表格页签/);
        input.value='https://alidocs.dingtalk.com/i/nodes/'+'a'.repeat(32)+'?sheetId=kgqie6hm';
        await btn('确定').onclick();
        assert.deepEqual(saved,[["r",input.value,[]]]);
        assert.match(document.body.textContent,/已保存，后台将自动核对并同步/);
        assert.equal(document.body.textContent?.includes('协作板'),false);
    } finally { ui.panel?.close(); delete g.sheetHost; delete g.window; await window.happyDOM.close(); }
});
