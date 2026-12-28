'use client';
import {useState} from 'react';
export function HealthCheck(){
  const [state,setState]=useState<'idle'|'checking'|'ok'|'error'>('idle');
  async function check(){
    setState('checking');
    try {const r=await fetch('/api/v1/health',{cache:'no-store',signal:AbortSignal.timeout(8000)});const v=await r.json();setState(r.ok&&v.status==='ok'?'ok':'error');}
    catch {setState('error');}
  }
  return <div className="status">
    <button className="action" disabled={state==='checking'} onClick={check}>{state==='checking'?'Checking…':'Check API & database'}</button>
    <p role="status" className={state==='ok'?'status-ok':state==='error'?'status-error':''}>{state==='ok'?'Connected':state==='error'?'Unavailable. Check server configuration.':null}</p>
  </div>;
}
