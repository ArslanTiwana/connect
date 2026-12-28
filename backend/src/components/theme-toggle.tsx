'use client';
import {useState} from 'react';
export function ThemeToggle(){
  const [dark,setDark]=useState(false);
  return <button className="action" aria-pressed={dark} onClick={()=>{document.documentElement.dataset.mode=dark?'light':'dark';setDark(!dark)}}>{dark?'Light mode':'Dark mode'}</button>;
}
