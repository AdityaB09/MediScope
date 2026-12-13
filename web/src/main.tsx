import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";

createRoot(document.getElementById("root")!).render(<EngineConnection><App /></EngineConnection>);


function EngineConnection({children}: {children: React.ReactNode}) {
  const [state,setState]=React.useState<'idle'|'connecting'|'ready'|'retry'>('idle');
  const [revision,setRevision]=React.useState(0);
  const active=React.useRef<AbortController|null>(null);
  React.useEffect(()=>()=>active.current?.abort(),[]);
  async function connect(){
    if(active.current)return;
    const controller=new AbortController();active.current=controller;setState('connecting');
    const urls=[(import.meta.env.VITE_API_BASE || 'https://mediscope-jtyv.onrender.com').replace(/\/+$/, '') + '/health', 'https://mediscope-python.onrender.com/health'];
    const deadline=Date.now()+120000;
    const timeout=setTimeout(()=>{controller.abort();setState('retry');},120000);
    try{
      while(!controller.signal.aborted && Date.now()<deadline){
        try{
          const responses=await Promise.all(urls.map(async url=>{
            const res=await fetch(url,{cache:'no-store',signal:controller.signal});
            if(!res.ok)throw Error('Health response');
            const json=await res.json();
            if(!(json.status==='ok'||json.status==='UP'||json.status==='healthy'||json.ok===true))throw Error('Not ready');
            return json;
          }));
          if(responses.length===urls.length&&!controller.signal.aborted){setState('ready');setRevision(v=>v+1);return;}
        }catch{if(controller.signal.aborted)return;}
        await new Promise(resolve=>setTimeout(resolve,3500));
      }
      if(!controller.signal.aborted)setState('retry');
    }finally{clearTimeout(timeout);if(active.current===controller)active.current=null;}
  }
  return <><section aria-label="Analysis engine" style={{margin:'12px auto',maxWidth:1200,padding:'12px 16px',display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap',border:'1px solid #52685c',borderRadius:10,background:'#202a26',color:'#f1f5f3',fontFamily:'system-ui,sans-serif'}}>
    <span role="status" aria-live="polite"><strong>{state==='ready'?'Analysis engine connected':state==='connecting'?'Connecting to analysis engine…':state==='retry'?'Connection not ready':'Analysis engine'}</strong>{state==='idle'&&<span style={{display:'block',fontSize:12,opacity:.85}}>Connect to start interactive processing.</span>}</span>
    <a href={(import.meta.env.VITE_API_BASE || 'https://mediscope-jtyv.onrender.com').replace(/\/+$/, '') + '/health'} target="_blank" rel="noopener noreferrer" style={{color:'#a4c5af',textDecoration:'underline'}}>Open backend ↗</a>{state!=='ready'&&<button type="button" disabled={state==='connecting'} onClick={connect} style={{border:'1px solid #a4c5af',borderRadius:7,padding:'8px 14px',background:'#a4c5af',color:'#17231d',fontWeight:600,cursor:'pointer'}}>{state==='connecting'?'Connecting…':state==='retry'?'Retry':'Start backend'}</button>}
  </section><React.Fragment key={revision}>{children}</React.Fragment></>;
}
