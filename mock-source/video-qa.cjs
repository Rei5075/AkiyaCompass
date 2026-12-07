const fs=require('fs');
const assert=require('node:assert/strict');
const {JSDOM}=require('/tmp/akiya-qa/node_modules/jsdom');
const html=fs.readFileSync('mock-video.html','utf8');
let revision='v1',reloads=0,poll,insideKey;
const fakeWindow={location:{hash:'#preview',reload(){reloads++;}}};
let injectedStyle;
const fakeDocument={getElementById(id){return id==='video-hidden-scrollbars'?injectedStyle:{};},createElement(){return {};},head:{appendChild(style){injectedStyle=style;style.isConnected=true;}},addEventListener(type,callback){if(type==='keydown')insideKey=callback;}};
const dom=new JSDOM(html,{url:'http://localhost:8080/mock-video.html?hide=1&screen=preview',runScripts:'dangerously',pretendToBeVisual:true,beforeParse(w){
  Object.defineProperty(w.HTMLIFrameElement.prototype,'contentWindow',{get(){return fakeWindow;}});
  Object.defineProperty(w.HTMLIFrameElement.prototype,'contentDocument',{get(){return fakeDocument;}});
  w.fetch=async(url,options)=>{assert.equal(options.method,'HEAD');assert.equal(options.cache,'no-store');return {ok:true,headers:{get(){return revision;}}};};
  w.setInterval=(callback,delay)=>{assert.equal(delay,3000);poll=callback;return 1;};
  w.ResizeObserver=class { observe() {} };
}});
(async()=>{
  const w=dom.window,d=w.document;await new Promise(resolve=>setTimeout(resolve,0));
  const frame=d.querySelector('#mock-screen');assert.equal(Number(frame.width),402);assert.equal(Number(frame.height),874);assert.ok(decodeURIComponent(frame.src).endsWith('AkIya Compass.html#preview'));
  assert.equal(d.querySelector('.video-tools').hidden,true);frame.dispatchEvent(new w.Event('load'));
  assert.ok(injectedStyle.textContent.includes('scrollbar-width: none')&&injectedStyle.textContent.includes('*::-webkit-scrollbar'));
  const firstStyle=injectedStyle;frame.dispatchEvent(new w.Event('load'));assert.equal(injectedStyle,firstStyle);
  insideKey({key:'h',target:{closest:()=>null},preventDefault(){}});assert.equal(d.querySelector('.video-tools').hidden,false);
  d.querySelector('[data-screen="result"]').click();assert.equal(fakeWindow.location.hash,'result');
  await poll();assert.equal(reloads,0);revision='v2';await poll();assert.equal(reloads,1);assert.equal(fakeWindow.location.hash,'result');await poll();assert.equal(reloads,1);
  assert.ok(!html.includes('<template')&&!html.includes('const applicant'));
  console.log('PASS: direct source reference, startup route/hidden controls, iframe hotkeys and automatic reload only when generated HTML revision changes');
  w.close();
})().catch(error=>{console.error(error);dom.window.close();process.exitCode=1;});
