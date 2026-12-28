import Link from 'next/link';
export default function PresidentPage(){
  return <><div className="hero"><p className="preview">Development preview</p><h1>President dashboard</h1><p>Access will require a current presidential role. Elections and approvals have not been implemented.</p></div><Link className="action" href="/">Back to foundation</Link></>;
}
