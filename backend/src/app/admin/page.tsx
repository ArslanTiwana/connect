import Link from 'next/link';
export default function AdminPage(){
  return <><div className="hero"><p className="preview">Development preview</p><h1>Administration</h1><p>Administrative sign-in and tenant-scoped member records will be implemented in Phase 01. No private data is accessible here.</p></div><Link className="action" href="/">Back to foundation</Link></>;
}
