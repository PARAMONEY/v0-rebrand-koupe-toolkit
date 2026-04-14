// ThePlug Toolkit - Renderer Script
// Rebranded from Koupe Toolkit - HWID removed

function switchTab(name) {
  try {
    var tabs = document.querySelectorAll('.tab');
    var panes = document.querySelectorAll('.pane');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.remove('active');
    for (var i = 0; i < panes.length; i++) { panes[i].classList.remove('active'); panes[i].style.display = 'none'; }
    var clicked = document.querySelector('.tab[data-tab="' + name + '"]');
    if (clicked) clicked.classList.add('active');
    var pane = document.getElementById('pane-' + name);
    if (pane) { pane.style.display = 'flex'; pane.classList.add('active'); }
  } catch(err) { console.error('switchTab error:', err); }
}

var api = window.api;
var $=function(s){return document.getElementById(s)};
var $$=function(s){return document.querySelectorAll(s)};
var ICONS={info:'\u2192',success:'\u2713',error:'\u2717',warn:'\u26A0'};
function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML}
function ts(){return new Date().toLocaleTimeString()}
function fmtB(b){if(b<1024)return b+' B';if(b<1048576)return(b/1024).toFixed(1)+' KB';if(b<1073741824)return(b/1048576).toFixed(1)+' MB';return(b/1073741824).toFixed(2)+' GB'}

/* LOG HELPERS */
function addLog(targetId,type,msg){
  try {
  var el=$(targetId);if(!el)return;
  var em=el.querySelector('.empty-s');if(em)em.remove();
  var d=document.createElement('div');
  d.className='le '+type;
  d.innerHTML='<span class="ts">'+ts()+'</span><span class="ic">'+(ICONS[type]||'\xB7')+'</span><span class="msg">'+esc(msg)+'</span>';
  el.appendChild(d);el.scrollTop=el.scrollHeight;
  } catch(err){console.error('addLog error:',err)}
}
function clearLog(id){try{$(id).innerHTML=''}catch(e){}}

/* log filters */
var logFilters={};
try {
  var logTabs=$$('.log-tab');
  for(var li=0;li<logTabs.length;li++){(function(t){t.addEventListener('click',function(){var target=t.dataset.t;var filter=t.dataset.f;var siblings=t.parentElement.querySelectorAll('.log-tab');for(var si=0;si<siblings.length;si++)siblings[si].classList.remove('active');t.classList.add('active');logFilters[target]=filter;var entries=$(target).querySelectorAll('.le');for(var ei=0;ei<entries.length;ei++){entries[ei].style.display=(filter==='all'||entries[ei].classList.contains(filter))?'':'none'}})})(logTabs[li])}
} catch(e){console.error('log filter init:',e)}

/* step toggles */
try {
  var stToggles=$$('.step-toggle');
  for(var si=0;si<stToggles.length;si++){(function(t){t.addEventListener('click',function(){t.classList.toggle('on')})})(stToggles[si])}
} catch(e){console.error('step toggle init:',e)}

/* ════════════════════════════════════════════
   PIPELINE
════════════════════════════════════════════ */
var pipeState={running:false,resources:[],timer:null,start:0};
var pipeStats={dumped:0,decrypted:0,fixed:0,errors:0};

try {
$('btnPipeConn').addEventListener('click',function(){
  var cfx=$('pipeCfx').value.trim();if(!cfx){addLog('pipeLog','error','Enter a CFX server link first');return}
  $('btnPipeConn').disabled=true;$('btnPipeConn').innerHTML='&#9203; Connecting...';
  addLog('pipeLog','info','Connecting to '+cfx+' to fetch resource list...');
  api.pipelineConnect(cfx).then(function(r){
    $('btnPipeConn').disabled=false;$('btnPipeConn').innerHTML='&#128279; Browse';
    if(r.success){
      pipeState.resources=r.resources.map(function(res){return{name:res.name,fileCount:res.fileCount||0,streamFileCount:res.streamFileCount||0,selected:true}});
      pipeRenderRes();$('pipeResPanel').style.display='';
      addLog('pipeLog','success','Connected - '+r.resources.length+' resources (all selected by default)');
    }else{addLog('pipeLog','error','Connection failed: '+(r.error||'unknown'))}
  }).catch(function(){$('btnPipeConn').disabled=false;$('btnPipeConn').innerHTML='&#128279; Browse'});
});
$('pipeCfx').addEventListener('keydown',function(e){if(e.key==='Enter')$('btnPipeConn').click()});

$('btnPipeRun').addEventListener('click',function(){
  var cfx=$('pipeCfx').value.trim();if(!cfx){addLog('pipeLog','error','Enter a CFX server link');return}
  var steps={};var toggles=$$('.step-toggle');for(var i=0;i<toggles.length;i++){steps[toggles[i].dataset.step]=toggles[i].classList.contains('on')}
  if(!steps.dump&&!steps.decrypt&&!steps.fix){addLog('pipeLog','error','Enable at least one step');return}
  var resNames=null;
  if(pipeState.resources.length>0){var sel=[];for(var i=0;i<pipeState.resources.length;i++){if(pipeState.resources[i].selected)sel.push(pipeState.resources[i].name)}if(sel.length>0&&sel.length<pipeState.resources.length)resNames=sel}
  $('btnPipeRun').disabled=true;$('btnPipeStop').disabled=false;$('btnPipeConn').disabled=true;
  clearLog('pipeLog');pipeStats={dumped:0,decrypted:0,fixed:0,errors:0};pipeState.running=true;
  $('pipeDumped').textContent='0';$('pipeDecrypted').textContent='0';$('pipeFixed').textContent='0';$('pipeErrors').textContent='0';$('pipeTime').textContent='00:00';$('pipeProg').style.width='0%';
  pipeStartTimer();
  var info='Pipeline starting - Dump:'+(steps.dump?'ON':'OFF')+' Decrypt:'+(steps.decrypt?'ON':'OFF')+' Fix:'+(steps.fix?'ON':'OFF');
  if(resNames)info+=' ('+resNames.length+'/'+pipeState.resources.length+' resources)';else if(pipeState.resources.length>0)info+=' (all '+pipeState.resources.length+' resources)';
  addLog('pipeLog','info',info);
  api.pipelineRun({cfxLink:cfx,resourceNames:resNames,steps:steps}).then(function(r){
    $('btnPipeRun').disabled=false;$('btnPipeStop').disabled=true;$('btnPipeConn').disabled=false;
    if(r.success)addLog('pipeLog','success','Pipeline finished');else addLog('pipeLog','error','Failed: '+(r.error||'unknown'));
  });
});
$('btnPipeStop').addEventListener('click',function(){api.pipelineStop();addLog('pipeLog','warn','Stop requested...')});
$('pipeClear').addEventListener('click',function(){clearLog('pipeLog');$('pipeLog').innerHTML='<div class="empty-s"><div class="ico">&#128640;</div>Log cleared</div>';pipeStats={dumped:0,decrypted:0,fixed:0,errors:0};$('pipeDumped').textContent='0';$('pipeDecrypted').textContent='0';$('pipeFixed').textContent='0';$('pipeErrors').textContent='0';$('pipeTime').textContent='--';$('pipeProg').style.width='0%'});
$('pipeSelAll').addEventListener('click',function(){for(var i=0;i<pipeState.resources.length;i++)pipeState.resources[i].selected=true;pipeRenderRes()});
$('pipeSelNone').addEventListener('click',function(){for(var i=0;i<pipeState.resources.length;i++)pipeState.resources[i].selected=false;pipeRenderRes()});
$('pipeResSearch').addEventListener('input',function(){pipeRenderRes()});
} catch(e){console.error('Pipeline init:',e)}

function pipeRenderRes(){
  try{
  var search=$('pipeResSearch')?$('pipeResSearch').value.toLowerCase():'';
  var items=[];for(var i=0;i<pipeState.resources.length;i++){if(pipeState.resources[i].name.toLowerCase().indexOf(search)!==-1)items.push(pipeState.resources[i])}
  var list=$('pipeResList');
  if(!items.length){list.innerHTML='<div class="empty-s" style="font-size:10px">No match</div>';pipeUpdateSel();return}
  var html='';for(var i=0;i<items.length;i++){var r=items[i];html+='<label class="ri"><input type="checkbox" data-name="'+esc(r.name)+'" '+(r.selected?'checked':'')+'><span class="ri-name">'+esc(r.name)+'</span><span class="ri-files">'+((r.fileCount||0)+(r.streamFileCount||0))+'f</span></label>'}
  list.innerHTML=html;
  var cbs=list.querySelectorAll('input[type=checkbox]');
  for(var ci=0;ci<cbs.length;ci++){(function(cb){cb.addEventListener('change',function(){for(var ri=0;ri<pipeState.resources.length;ri++){if(pipeState.resources[ri].name===cb.dataset.name){pipeState.resources[ri].selected=cb.checked;break}}pipeUpdateSel()})})(cbs[ci])}
  pipeUpdateSel();
  }catch(err){console.error('pipeRenderRes:',err)}
}
function pipeUpdateSel(){var s=0;for(var i=0;i<pipeState.resources.length;i++){if(pipeState.resources[i].selected)s++}$('pipeSelCount').textContent=s;$('pipeTotalCount').textContent=pipeState.resources.length}
function pipeStartTimer(){pipeState.start=Date.now();clearInterval(pipeState.timer);pipeState.timer=setInterval(function(){var s=Math.floor((Date.now()-pipeState.start)/1000);$('pipeTime').textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')},1000)}
function pipeStopTimer(){clearInterval(pipeState.timer)}

/* ════════════════════════════════════════════
   DUMPER
════════════════════════════════════════════ */
var dState={resources:[],dumping:false,timer:null,start:0,logEntries:[]};

try {
$('btnDConnect').addEventListener('click',function(){
  var link=$('dCfx').value.trim();if(!link)return;
  $('btnDConnect').disabled=true;$('btnDConnect').textContent='Connecting...';
  $('dFootDot').className='spdot blink';$('dFootStatus').textContent='Connecting...';
  addLog('dLog','info','Connecting to '+link+'...');
  api.dumperConnect(link).then(function(r){
    $('btnDConnect').disabled=false;$('btnDConnect').textContent='Connect to Server';
    if(!r.success){$('dFootDot').className='spdot';$('dFootStatus').textContent='Connection failed'}
  });
});
$('dCfx').addEventListener('keydown',function(e){if(e.key==='Enter')$('btnDConnect').click()});

$('btnDDumpSel').addEventListener('click',function(){
  var names=[];for(var i=0;i<dState.resources.length;i++){if(dState.resources[i].selected)names.push(dState.resources[i].name)}
  if(!names.length)return;dSetDumping(true);dStartTimer();api.dumperDump(names);
});
$('btnDDumpAll').addEventListener('click',function(){dSetDumping(true);dStartTimer();api.dumperDumpAll()});
$('btnDStop').addEventListener('click',function(){api.dumperStop();addLog('dLog','warn','Stop requested...')});

$('dSelAll').addEventListener('click',function(){for(var i=0;i<dState.resources.length;i++)dState.resources[i].selected=true;dRenderRes()});
$('dSelNone').addEventListener('click',function(){for(var i=0;i<dState.resources.length;i++)dState.resources[i].selected=false;dRenderRes()});
$('dInvert').addEventListener('click',function(){for(var i=0;i<dState.resources.length;i++)dState.resources[i].selected=!dState.resources[i].selected;dRenderRes()});
$('dSearch').addEventListener('input',function(){dRenderRes()});
$('dCopyLog').addEventListener('click',function(){var t=dState.logEntries.map(function(e){return '['+e.ts+'] ['+e.type+'] '+e.msg}).join('\n');navigator.clipboard.writeText(t);addLog('dLog','info','Log copied')});
$('dClearLog').addEventListener('click',function(){dState.logEntries=[];$('dLog').innerHTML='<div class="empty-s"><div class="ico">&#128203;</div>Log cleared</div>'});
} catch(e){console.error('Dumper init:',e)}

function dRenderRes(){
  try {
  var search=$('dSearch').value.toLowerCase();
  var items=[];for(var i=0;i<dState.resources.length;i++){if(dState.resources[i].name.toLowerCase().indexOf(search)!==-1)items.push(dState.resources[i])}
  var list=$('dResList');
  if(!items.length){list.innerHTML='<div class="empty-s">No resources match</div>';dUpdateSel();return}
  var html='';for(var i=0;i<items.length;i++){var r=items[i];html+='<label class="ri"><input type="checkbox" data-name="'+esc(r.name)+'" '+(r.selected?'checked':'')+'><span class="ri-name">'+esc(r.name)+'</span><span class="ri-files">'+((r.fileCount||0)+(r.streamFileCount||0))+'f</span></label>'}
  list.innerHTML=html;
  var cbs=list.querySelectorAll('input[type=checkbox]');
  for(var ci=0;ci<cbs.length;ci++){(function(cb){cb.addEventListener('change',function(){for(var ri=0;ri<dState.resources.length;ri++){if(dState.resources[ri].name===cb.dataset.name){dState.resources[ri].selected=cb.checked;break}}dUpdateSel()})})(cbs[ci])}
  dUpdateSel();
  } catch(err){console.error('dRenderRes:',err)}
}
function dUpdateSel(){var s=0;for(var i=0;i<dState.resources.length;i++){if(dState.resources[i].selected)s++}$('dSelCount').textContent=s;$('dTotalCount').textContent=dState.resources.length;$('btnDDumpSel').disabled=s===0||dState.dumping}
function dSetDumping(v){dState.dumping=v;$('btnDDumpSel').disabled=v;$('btnDDumpAll').disabled=v;$('btnDStop').disabled=!v;$('btnDConnect').disabled=v;if(v){$('dFootDot').className='spdot blink';$('dFootStatus').textContent='Dumping...';$('dProg').style.width='0%'}}
function dStartTimer(){dState.start=Date.now();clearInterval(dState.timer);dState.timer=setInterval(function(){var s=Math.floor((Date.now()-dState.start)/1000);$('dTime').textContent=String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')},1000)}
function dStopTimer(){clearInterval(dState.timer)}

/* ════════════════════════════════════════════
   DECRYPTOR
════════════════════════════════════════════ */
var decSt={total:0,processed:0,success:0,failed:0,copied:0,isProcessing:false,currentRes:'',start:0,feedCounts:{success:0,copied:0,failed:0},queue:[]};

try {
$('btnDecIn').addEventListener('click',function(){api.selectFolder().then(function(p){if(p){$('decIn').value=p;decRefreshQueue(p)}})});
$('btnDecOut').addEventListener('click',function(){var d=$('decOut').value;if(d)api.openFolder(d);else api.getInfo().then(function(info){api.openFolder(info.decryptOutputDir)})});
$('btnDecKeyFile').addEventListener('click',function(){var type=document.querySelector('input[name=decKeyType]:checked').value;if(type==='file'){var gDir=window._info?window._info.grantsDir:undefined;api.selectFile(gDir).then(function(f){if(f)$('decKey').value=f})}else $('decKey').focus()});
var radios=document.querySelectorAll('input[name=decKeyType]');
for(var ri=0;ri<radios.length;ri++){(function(r){r.addEventListener('change',function(e){$('decKey').value='';if(e.target.value==='cfx'){$('decKey').placeholder='Enter CFX key (starts with cfxk_)...';$('btnDecKeyFile').style.display='none'}else{$('decKey').placeholder='Browse for grants.txt or paste here...';$('btnDecKeyFile').style.display=''}})})(radios[ri])}

$('btnDecStart').addEventListener('click',function(){
  if(decSt.isProcessing)return;
  var inputDir=$('decIn').value,outputDir=$('decOut').value,keySource=$('decKey').value;
  if(!inputDir||!outputDir||!keySource){decSlog('Please configure all settings first.','warn');return}
  decSt.isProcessing=true;decSt.start=Date.now();
  decSt.total=0;decSt.processed=0;decSt.success=0;decSt.failed=0;decSt.copied=0;
  decSt.feedCounts={success:0,copied:0,failed:0};for(var i=0;i<decSt.queue.length;i++)decSt.queue[i].status='ready';
  $('btnDecStart').disabled=true;$('btnDecStart').innerHTML='<span style="display:inline-block;width:11px;height:11px;border:2px solid rgba(255,255,255,.2);border-top-color:#fff;border-radius:50%;animation:spin .6s linear infinite"></span> Processing...';
  decSlog('Starting decryption...','accent');
  $('decFeed').innerHTML='';$('decHeroName').textContent='Initializing...';$('decHeroStatus').textContent='Starting decryption process...';
  api.decryptStart({inputDir:inputDir,outputDir:outputDir,keySource:keySource}).then(function(r){if(!r.success)decSlog('Error: '+(r.error||'Unknown'),'error')}).catch(function(e){decSlog('Error: '+e.message,'error')}).finally(function(){decSt.isProcessing=false;$('btnDecStart').disabled=false;$('btnDecStart').innerHTML='<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg> Start Decryption'});
});
$('btnDecClear').addEventListener('click',function(){decSt.total=0;decSt.processed=0;decSt.success=0;decSt.failed=0;decSt.copied=0;decSt.feedCounts={success:0,copied:0,failed:0};decUpdateStats();$('decFeed').innerHTML='<div class="empty-s" style="font-size:11px">Waiting for decryption to start...</div>';$('decHeroName').textContent='Waiting to start...';$('decHeroStatus').textContent='Configure settings and click Start'});
$('decSlogClear').addEventListener('click',function(){$('decSlog').innerHTML='';decSlog('Log cleared.','info')});
$('btnDecRefresh').addEventListener('click',function(){decRefreshQueue($('decIn').value)});
} catch(e){console.error('Decryptor init:',e)}

function decSlog(msg,type){if(!type)type='info';try{var el=$('decSlog');var d=document.createElement('div');d.className='le '+(type==='accent'?'info':type);d.innerHTML='<span class="ts" style="font-size:9px">'+ts()+'</span><span class="msg">'+esc(msg)+'</span>';el.appendChild(d);el.scrollTop=el.scrollHeight}catch(e){}}
function decRefreshQueue(folder){if(!folder)return;api.getFiles(folder).then(function(files){var dirs=[];for(var i=0;i<files.length;i++){if(files[i].type==='directory')dirs.push(files[i])}decSt.queue=dirs.map(function(d){return{name:d.name,status:'ready'}});decRenderQueue()}).catch(function(){})}
function decRenderQueue(){var el=$('decQueue');if(!decSt.queue.length){el.innerHTML='<div class="qi"><span class="qi-ico">&#128193;</span><span class="qi-name">No resource folders</span></div>';return}
  var html='';for(var i=0;i<decSt.queue.length;i++){var q=decSt.queue[i];var cls=q.status==='processing'?'processing':q.status==='success'?'success':q.status==='failed'?'failed':'';var ico=cls==='success'?'\u2705':cls==='failed'?'\u274C':cls==='processing'?'\u2699\uFE0F':'\uD83D\uDCC1';html+='<div class="qi '+cls+'"><span class="qi-ico">'+ico+'</span><span class="qi-name">'+esc(q.name)+'</span><span class="qi-dot"></span></div>'}el.innerHTML=html}
function decUpdateStats(){$('decTotal').textContent=decSt.total;$('decDone').textContent=decSt.processed;$('decOk').textContent=decSt.success;$('decFail').textContent=decSt.failed;$('decCopied').textContent=decSt.copied;$('decFeedOk').textContent=decSt.feedCounts.success;$('decFeedCp').textContent=decSt.feedCounts.copied;$('decFeedFl').textContent=decSt.feedCounts.failed;
  var pct=decSt.total>0?(decSt.processed/decSt.total)*100:0;pct=Math.min(decSt.isProcessing?99:100,pct);decUpdateRing(pct)}
function decUpdateRing(pct){var c=$('decRing'),r=46,circ=2*Math.PI*r;c.style.strokeDasharray=circ;c.style.strokeDashoffset=circ-(pct/100)*circ;$('decRingPct').textContent=Math.round(pct)+'%';$('decProg').style.width=pct+'%'}
function decAddFeed(name,status){try{var feed=$('decFeed');var es=feed.querySelector('.empty-s');if(es)es.remove();var tags={success:'OK',copied:'COPY',failed:'FAIL',processing:'...',resource:'RES'};var d=document.createElement('div');d.className='fi '+status;d.innerHTML='<span class="fi-dot"></span><span class="fi-name">'+esc(name)+'</span><span class="fi-tag">'+(tags[status]||status)+'</span>';feed.appendChild(d);feed.scrollTop=feed.scrollHeight;if(status==='success')decSt.feedCounts.success++;else if(status==='copied')decSt.feedCounts.copied++;else if(status==='failed')decSt.feedCounts.failed++}catch(e){}}
function decSetQueue(name,status){for(var i=0;i<decSt.queue.length;i++){if(decSt.queue[i].name===name){decSt.queue[i].status=status;break}}decRenderQueue()}

/* ════════════════════════════════════════════
   FIXER
════════════════════════════════════════════ */
var fixBusy=false;var fixW={0:{c:0,t:0},1:{c:0,t:0},2:{c:0,t:0},3:{c:0,t:0}};

function fixScan(){
  api.fixerScan().then(function(r){
    try {
    $('fixRpBadge').textContent=r.resources.length;
    $('fixInBadge').textContent=r.resources.length===0?'empty':r.resources.length+' resource'+(r.resources.length===1?'':'s');
    var sc=$('fixRScroll');sc.innerHTML='';
    if(!r.resources.length){sc.innerHTML='<div class="empty-s"><div class="ico" style="font-size:32px">&#128193;</div><div style="font-size:12px;font-weight:700;color:var(--t3)">No resources yet</div></div>';return}
    for(var i=0;i<r.resources.length;i++){var res=r.resources[i];var pct=res.modelCount+res.extraCount>0?Math.min(100,Math.round((res.modelCount/(res.modelCount+res.extraCount))*100)):0;var el=document.createElement('div');el.className='rc';el.innerHTML='<div class="rc-top"><div class="rc-ico">&#128193;</div><span class="rc-name" title="'+esc(res.name)+'">'+esc(res.name)+'</span><div class="rc-chips"><span class="rchip m">'+res.modelCount+' model</span><span class="rchip e">'+res.extraCount+' extra</span></div></div><div class="rcbar"><div class="rcfill" style="width:'+pct+'%"></div></div>';sc.appendChild(el)}
    fixLog('success','Found '+r.resources.length+' resources with '+r.modelCount+' model files');
    } catch(err){console.error('fixScan render:',err)}
  }).catch(function(err){console.error('fixScan:',err)});
}

function fixRun(){
  if(fixBusy)return;fixBusy=true;fixSetBusy(true);fixSetStatus('running','RUNNING');fixResetW();
  $('fixProgArea').style.display='flex';$('fixOutBtn').style.display='none';
  fixLog('head','-- ThePlug Vertex Fixer ----------------------------------');
  api.fixerRun().then(function(r){
    if(r){fixLog('success','Done in '+(r.elapsed||'?')+'s - '+r.fixed+' buffer(s) fixed across '+r.processed+' model file(s)');
      fixSetStat('fs1',r.fixed,'g');fixSetStat('fs2',r.processed,'g');fixSetStat('fs3',r.copied||0,'p');fixSetStat('fs4',(r.elapsed||'?')+'s','p');
      $('fixOutBtn').style.display='flex';$('fixOutBadge').textContent='Done';fixDoneW();fixSetStatus('done','DONE');fixScan()}
    $('fixProgFill').style.width='100%';$('fixProgPct').textContent='100%';
    setTimeout(function(){$('fixProgArea').style.display='none'},1400);
    fixSetBusy(false);fixBusy=false;
  }).catch(function(e){fixLog('error','Error: '+e.message);fixSetStatus('error','ERROR');fixSetBusy(false);fixBusy=false});
}

function fixSetBusy(on){$('fixRunBtn').disabled=on;$('fixRunBtn').innerHTML=on?'&#9203; Processing...':'&#9654; Run Fixer';$('fixRunHint').innerHTML=on?'Working... please wait.':'Drop MLO folders into<br><b style="color:var(--t3)">input</b>, then hit Run.'}
function fixSetStatus(s,t){$('fixSpill').className='spill '+s;$('fixSpdot').className='spdot'+(s==='running'?' blink':'');$('fixSplbl').textContent=t}
function fixSetStat(id,val,cls){var el=$(id);el.textContent=val;el.className='fix-sv '+cls;$(id.replace('fs','fsl')).className='fix-sl lit'}
function fixSetW(id,c,t){fixW[id]={c:c,t:t};var p=t>0?Math.round(c/t*100):0;$('wf'+id).style.width=p+'%';$('wp'+id).textContent=t>0?p+'%':'-';$('wd'+id).className=p>0&&p<100?'wdot on':p>=100?'wdot done':'wdot';var tot=0,don=0;for(var k in fixW){tot+=fixW[k].t;don+=fixW[k].c}var pp=tot>0?Math.round(don/tot*100):0;$('fixProgFill').style.width=pp+'%';$('fixProgPct').textContent=pp+'%';$('fixProgLbl').textContent='Processing '+don+' of '+tot+' model files...'}
function fixResetW(){for(var i=0;i<4;i++){fixW[i]={c:0,t:0};$('wf'+i).style.width='0%';$('wp'+i).textContent='-';$('wd'+i).className='wdot'}$('fixProgFill').style.width='0%';$('fixProgPct').textContent='0%'}
function fixDoneW(){for(var i=0;i<4;i++){$('wf'+i).style.width='100%';$('wp'+i).textContent='100%';$('wd'+i).className='wdot done'}}
function fixLog(level,msg){try{var body=$('fixLog');var es=body.querySelector('.empty-s');if(es)es.remove();var d=document.createElement('div');d.className='le '+(level==='head'?'info':level==='done'?'success':level);d.innerHTML='<span class="ts">'+ts()+'</span><span class="ic">'+(ICONS[level]||'\xB7')+'</span><span class="msg"'+(level==='head'?' style="font-weight:700;color:var(--accent-hi)"':'')+'>'+esc(msg)+'</span>';body.appendChild(d);body.scrollTop=body.scrollHeight}catch(e){}}
function fixClearLog(){$('fixLog').innerHTML='<div class="empty-s"><div class="ico" style="font-size:32px">&#128736;</div><div style="font-size:14px;font-weight:700;color:var(--t3)">Log cleared</div></div>';$('fixProgArea').style.display='none';fixResetW();var ids=['fs1','fs2','fs3','fs4'];for(var i=0;i<ids.length;i++){$(ids[i]).textContent='-';$(ids[i]).className='fix-sv';$(ids[i].replace('fs','fsl')).className='fix-sl'}fixSetStatus('idle','IDLE');$('fixOutBtn').style.display='none';$('fixOutBadge').textContent='Ready'}
function fixOpenOut(){api.getInfo().then(function(info){api.openFolder(info.fixerOutputDir)})}
function openSmartOut(){api.getInfo().then(function(info){api.openFolder(info.smartOutputDir)})}
function openDumperOut(){api.openOutput()}
function openGrantsDir(){api.getInfo().then(function(info){api.openFolder(info.grantsDir)})}

/* ════════════════════════════════════════════
   IPC LISTENERS
════════════════════════════════════════════ */
try {
api.onLog(function(d){
  try {
  if(d.stage==='dump'){addLog('dLog',d.type,d.message);dState.logEntries.push({ts:d.timestamp||ts(),type:d.type,msg:d.message})}
  else if(d.stage==='fix'){fixLog(d.type,d.message)}
  if(d.stage)addLog('pipeLog',d.type,'['+d.stage.toUpperCase()+'] '+d.message);
  if(pipeState.running){
    if(d.stage==='decrypt'&&d.type==='success'&&d.message&&d.message.indexOf('Decrypted:')===0){pipeStats.decrypted++;$('pipeDecrypted').textContent=pipeStats.decrypted}
    if(d.stage==='fix'&&d.type==='success'&&(!d.message||d.message.indexOf('Vertex fix complete')===-1)){pipeStats.fixed++;$('pipeFixed').textContent=pipeStats.fixed}
    if(d.type==='error'){pipeStats.errors++;$('pipeErrors').textContent=pipeStats.errors}
  }
  } catch(err){console.error('onLog handler error:',err)}
});

api.onDumpStats(function(d){
  try {
  var speed=(d.speed/1048576).toFixed(1);$('dSpeed').textContent=speed;$('hSpeed').textContent=speed;
  $('dFiles').textContent=d.filesProcessed+'/'+d.filesTotal;$('hFiles').textContent=d.filesProcessed;
  $('dResources').textContent=d.resourcesDone+'/'+d.resourcesTotal;$('dErrors').textContent=d.errors;
  var mb=(d.totalBytes/1048576).toFixed(1);$('dData').textContent=mb>1024?(mb/1024).toFixed(2)+' GB':mb+' MB';
  if(d.filesTotal>0)$('dProg').style.width=Math.min(100,(d.filesProcessed/d.filesTotal)*100)+'%';
  if(pipeState.running){$('pipeDumped').textContent=d.resourcesDone||0;if(d.filesTotal>0)$('pipeProg').style.width=Math.min(95,(d.filesProcessed/d.filesTotal)*95)+'%'}
  } catch(err){console.error('onDumpStats error:',err)}
});

api.onResources(function(d){
  try {
  dState.resources=d.map(function(r){return Object.assign({},r,{selected:false})});dRenderRes();
  $('hRes').textContent=d.length;$('btnDDumpAll').disabled=false;
  $('dFootDot').className='spdot';$('dFootDot').style.background='var(--ok)';$('dFootDot').style.boxShadow='0 0 6px var(--ok)';
  $('dFootStatus').textContent='Connected - '+d.length+' resources';
  addLog('dLog','success','Connected - '+d.length+' resources found');
  } catch(err){console.error('onResources error:',err)}
});

api.onDumpComplete(function(d){try{dSetDumping(false);dStopTimer();$('dProg').style.width='100%';$('dFootDot').style.background='var(--ok)';$('dFootStatus').textContent='Done - '+d.filesProcessed+' files, '+d.errors+' errors';addLog('dLog','success','Dump complete')}catch(err){console.error(err)}});

api.onDecryptProgress(function(d){
  try {
  switch(d.type){
    case 'start':$('decHeroName').textContent='Starting...';$('decHeroStatus').textContent=d.message||'Initializing...';decSlog('Decryption started.','accent');break;
    case 'resource_start':decSt.currentRes=d.resourceName;if(d.fileCount)decSt.total+=d.fileCount;$('decHeroName').textContent='Resource: '+d.resourceName;$('decHeroStatus').textContent='Processing (ID: '+d.resourceId+')...';$('decResName').textContent=d.resourceName;$('decEncType').textContent='FXAP';decSetQueue(d.resourceName,'processing');decAddFeed('\uD83D\uDCC1 '+d.resourceName,'resource');decSlog('Resource: '+d.resourceName+' - ID '+d.resourceId+' ('+(d.fileCount||'?')+' files)');break;
    case 'file_start':$('decHeroName').textContent=d.file;$('decHeroStatus').textContent='Decrypting...';$('decEncType').textContent='ChaCha20';break;
    case 'file_success':decSt.success++;$('decHeroName').textContent=d.file;$('decHeroStatus').textContent='Decrypted';decAddFeed(d.file,'success');break;
    case 'file_failed':decSt.failed++;$('decHeroName').textContent=d.file;$('decHeroStatus').textContent='Failed';decAddFeed(d.file,'failed');decSlog('Failed: '+d.file+' - '+(d.error||'Unknown'),'error');break;
    case 'file_copied':decSt.copied++;decAddFeed(d.file,'copied');break;
    case 'resource_complete':decSetQueue(d.resourceName,'success');decSlog(d.resourceName+' complete','success');break;
    case 'resource_error':decSetQueue(d.resourceName,'failed');decSlog(d.resourceName+': '+d.error,'error');break;
    case 'calc_fallback':decSlog(d.resourceName+': using fallback key','accent');break;
    case 'id_updated':decSlog('Key updated for '+d.resourceName+' -> ID '+d.newId,'warn');break;
  }
  if(d.type==='file_success'||d.type==='file_failed'||d.type==='file_copied'){decSt.processed++;if(decSt.start>0&&decSt.processed>0){var e=(Date.now()-decSt.start)/1000;$('decSpeed').textContent=(decSt.processed/e).toFixed(1)+' f/s'}}
  decUpdateStats();
  } catch(err){console.error('onDecryptProgress error:',err)}
});

api.onDecryptComplete(function(){try{decUpdateRing(100);$('decHeroName').textContent='All Done';$('decHeroStatus').textContent='Every file has been processed';decSlog('All done - '+decSt.success+' decrypted, '+decSt.copied+' copied, '+decSt.failed+' failed.','success')}catch(err){console.error(err)}});

api.onPipelineComplete(function(d){try{$('pipeDumped').textContent=d.dumped||0;$('pipeDecrypted').textContent=d.decrypted||0;$('pipeFixed').textContent=d.fixed||0;$('pipeErrors').textContent=d.errors||0;$('pipeTime').textContent=(d.elapsed||'0')+'s';$('pipeProg').style.width='100%';pipeState.running=false;pipeStopTimer();$('btnPipeRun').disabled=false;$('btnPipeStop').disabled=true;$('btnPipeConn').disabled=false}catch(err){console.error(err)}});

api.onFixerProgress(function(d){try{fixSetW(d.workerId,d.current,d.total)}catch(err){console.error(err)}});
api.onFixerStart(function(d){try{addLog('pipeLog','info','[FIX] Queued: '+d.modelCount+' model file(s), '+d.extraCount+' extra file(s)')}catch(err){console.error(err)}});
} catch(ipcErr) { console.error('IPC listener setup error:', ipcErr); }

/* ════════════════════════════════════════════
   INIT
════════════════════════════════════════════ */
try {
(function(){
  if (!api || !api.getInfo) return;
  api.getInfo().then(function(info){
    try {
    window._info = info;
    $('fixInPath').textContent=info.fixerInputDir;
    $('fixOutPath').textContent=info.fixerOutputDir;
    $('fixInCard').onclick=function(){api.openFolder(info.fixerInputDir)};
    $('fixOutCard').onclick=function(){api.openFolder(info.fixerOutputDir)};
    $('decIn').value=info.decryptInputDir;
    $('decOut').value=info.decryptOutputDir;
    decRefreshQueue(info.decryptInputDir);
    } catch(err){console.error('init error:',err)}
  });
})();
} catch(initErr) { console.error('Init error:', initErr); }

/* ════════════════════════════════════════════
   BACKGROUND CANVAS
════════════════════════════════════════════ */
(function(){
  const canvas=$('bgC'),ctx=canvas.getContext('2d');let W,H;
  function resize(){W=canvas.width=innerWidth;H=canvas.height=innerHeight}resize();addEventListener('resize',resize);

  const blobs=[
    {x:.04,y:.04,r:.42,vx:.00005,vy:.00003,blue:true,alpha:.10},
    {x:.96,y:.92,r:.36,vx:-.00004,vy:-.00004,blue:true,alpha:.08},
    {x:.50,y:.50,r:.28,vx:.00003,vy:-.00005,blue:false,alpha:.03},
    {x:.18,y:.82,r:.22,vx:.00006,vy:.00002,blue:true,alpha:.06}
  ].map(b=>({...b,pulse:Math.random()*Math.PI*2,ps:.003+Math.random()*.003}));

  const beams=Array.from({length:4},(_,i)=>({x:Math.random()*1.4-.2,angle:-.22+Math.random()*.44,width:50+Math.random()*90,alpha:.008+Math.random()*.012,speed:.00006+Math.random()*.00008,blue:i<3}));
  const GRID=38;

  function mkP(){const roll=Math.random(),blue=roll<.3;return{x:Math.random(),y:Math.random(),r:blue?.9+Math.random()*1.4:.5+Math.random()*.9,vx:(Math.random()-.5)*.0002,vy:(Math.random()-.5)*.0002,alpha:blue?.4+Math.random()*.4:.12+Math.random()*.18,blue,pulse:Math.random()*Math.PI*2,ps:.008+Math.random()*.018}}
  const particles=Array.from({length:80},mkP);

  function mkE(){return{x:Math.random(),y:1.04+Math.random()*.08,vx:(Math.random()-.5)*.0004,vy:-(.0003+Math.random()*.001),life:1,decay:.0018+Math.random()*.0025,r:.8+Math.random()*1.6,trail:[]}}
  const embers=Array.from({length:25},mkE);

  function mkS(){return{y:Math.random(),speed:.00005+Math.random()*.00015,alpha:.025+Math.random()*.045,w:.4+Math.random()*.9,blue:Math.random()<.6}}
  const scans=Array.from({length:5},mkS);

  function draw(){
    ctx.clearRect(0,0,W,H);
    ctx.save();ctx.globalCompositeOperation='screen';
    blobs.forEach(b=>{b.x+=b.vx;b.y+=b.vy;if(b.x<-b.r)b.x=1+b.r;if(b.x>1+b.r)b.x=-b.r;if(b.y<-b.r)b.y=1+b.r;if(b.y>1+b.r)b.y=-b.r;b.pulse+=b.ps;const a=b.alpha*(.8+.2*Math.sin(b.pulse)),bx=b.x*W,by=b.y*H,br=b.r*Math.max(W,H),g=ctx.createRadialGradient(bx,by,0,bx,by,br);if(b.blue){g.addColorStop(0,`rgba(0,120,200,${a})`);g.addColorStop(.5,`rgba(0,70,140,${a*.35})`);g.addColorStop(1,'rgba(0,0,0,0)')}else{g.addColorStop(0,`rgba(40,40,40,${a})`);g.addColorStop(1,'rgba(0,0,0,0)')}ctx.beginPath();ctx.arc(bx,by,br,0,Math.PI*2);ctx.fillStyle=g;ctx.fill()});
    ctx.restore();

    ctx.save();ctx.globalCompositeOperation='screen';
    beams.forEach(b=>{b.x+=b.speed;if(b.x>1.4)b.x=-.4;const bx=b.x*W,hw=b.width/2,rgb=b.blue?'0,120,200':'70,70,70',g=ctx.createLinearGradient(bx-hw,0,bx+hw,0);g.addColorStop(0,`rgba(${rgb},0)`);g.addColorStop(.5,`rgba(${rgb},${b.alpha})`);g.addColorStop(1,`rgba(${rgb},0)`);ctx.save();ctx.translate(bx,H/2);ctx.rotate(b.angle);ctx.translate(-bx,-H/2);ctx.fillStyle=g;ctx.fillRect(bx-hw,-H,b.width,H*3);ctx.restore()});
    ctx.restore();

    ctx.globalCompositeOperation='source-over';
    for(let gx=0;gx<W;gx+=GRID)for(let gy=0;gy<H;gy+=GRID){ctx.beginPath();ctx.arc(gx,gy,.7,0,Math.PI*2);ctx.fillStyle='rgba(90,90,90,.12)';ctx.fill()}

    scans.forEach(s=>{s.y+=s.speed;if(s.y>1.01){s.y=-.01;s.alpha=.025+Math.random()*.045}ctx.beginPath();ctx.moveTo(0,s.y*H);ctx.lineTo(W,s.y*H);ctx.strokeStyle=s.blue?`rgba(0,140,210,${s.alpha})`:`rgba(160,160,160,${s.alpha*.25})`;ctx.lineWidth=s.w;ctx.stroke()});

    ctx.save();ctx.globalCompositeOperation='screen';
    for(let i=0;i<particles.length;i++)for(let j=i+1;j<particles.length;j++){const a=particles[i],b=particles[j],dist=Math.hypot((a.x-b.x)*W,(a.y-b.y)*H);if(dist<120){const fade=(1-dist/120)*.12;ctx.beginPath();ctx.moveTo(a.x*W,a.y*H);ctx.lineTo(b.x*W,b.y*H);ctx.strokeStyle=(a.blue||b.blue)?`rgba(0,140,210,${fade})`:`rgba(100,100,100,${fade*.35})`;ctx.lineWidth=.5;ctx.stroke()}}
    ctx.restore();

    ctx.save();ctx.globalCompositeOperation='screen';
    particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;if(p.x<0)p.x=1;if(p.x>1)p.x=0;if(p.y<0)p.y=1;if(p.y>1)p.y=0;p.pulse+=p.ps;const a=p.alpha*(.65+.35*Math.sin(p.pulse)),px=p.x*W,py=p.y*H,g=ctx.createRadialGradient(px,py,0,px,py,p.r*4);if(p.blue){g.addColorStop(0,`rgba(80,200,255,${a})`);g.addColorStop(.4,`rgba(0,140,210,${a*.6})`);g.addColorStop(1,'rgba(0,0,0,0)')}else{g.addColorStop(0,`rgba(180,180,180,${a})`);g.addColorStop(1,'rgba(0,0,0,0)')}ctx.beginPath();ctx.arc(px,py,p.r*4,0,Math.PI*2);ctx.fillStyle=g;ctx.fill()});
    ctx.restore();

    ctx.save();ctx.globalCompositeOperation='screen';
    embers.forEach(e=>{e.x+=e.vx;e.y+=e.vy;e.life-=e.decay;if(e.life<=0)Object.assign(e,mkE());e.trail.push({x:e.x,y:e.y,a:e.life});if(e.trail.length>8)e.trail.shift();e.trail.forEach((t,i)=>{const ta=t.a*((i+1)/e.trail.length)*.35,ex=t.x*W,ey=t.y*H;ctx.beginPath();ctx.arc(ex,ey,e.r*.8,0,Math.PI*2);ctx.fillStyle=`rgba(0,180,255,${ta})`;ctx.fill()});const ex=e.x*W,ey=e.y*H,eg=ctx.createRadialGradient(ex,ey,0,ex,ey,e.r*1.5);eg.addColorStop(0,`rgba(100,220,255,${e.life*.5})`);eg.addColorStop(.6,`rgba(0,140,210,${e.life*.3})`);eg.addColorStop(1,'rgba(0,0,0,0)');ctx.beginPath();ctx.arc(ex,ey,e.r*1.5,0,Math.PI*2);ctx.fillStyle=eg;ctx.fill()});
    ctx.restore();

    requestAnimationFrame(draw);
  }
  draw();
})();
