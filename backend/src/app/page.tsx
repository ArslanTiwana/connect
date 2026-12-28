import Link from 'next/link';
import {HealthCheck} from '@/components/health-check';
export default function Page(){
  return <><div className="hero"><p className="preview">Development preview</p><h1>TiwanaConnect</h1><p>Project foundation for the family administration and president portals.</p></div>
    <div className="panels">
      <section className="panel"><h2>Administration</h2><p>Member records and administrative permissions.</p><Link className="action primary" href="/admin">Open preview</Link></section>
      <section className="panel"><h2>President</h2><p>Restricted governance and welfare supervision.</p><Link className="action" href="/president">Open preview</Link></section>
    </div><HealthCheck/></>;
}
