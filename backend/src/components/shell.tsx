import Link from 'next/link';
import type {ReactNode} from 'react';
import {ThemeToggle} from './theme-toggle';
export function Shell({children}:{children:ReactNode}){
  return <><header><nav className="nav" aria-label="Main navigation"><Link className="brand" href="/">TiwanaConnect</Link><ThemeToggle/></nav></header><main className="frame">{children}</main></>;
}
