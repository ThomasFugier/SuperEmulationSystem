const paths={
 zoomIn:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M7 10h6m-3-3v6",
 zoomOut:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M7 10h6",
 forward:"M3 5v14l9-7ZM12 5v14l9-7Z",
 power:"M12 2v10M6.5 5a9 9 0 1 0 11 0",
 move:"M12 2v20M2 12h20M8 6l4-4 4 4M18 8l4 4-4 4M8 18l4 4 4-4M6 8l-4 4 4 4",
 eject:"M12 3 2 15h20L12 3ZM2 17h20v4H2Z",
 globe:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM2 12h20M12 2c-5.5 5.2-5.5 14.8 0 20 5.5-5.2 5.5-14.8 0-20Z",
 search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
 home:"M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z",
 games:"M5 3h12l2 2v15a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM8 7h7M8 11h7M9 17h6",
 grid:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
 pad:"M7 6h10q3 0 4 5l1 6q0 5-5 1l-2-2H9l-2 2q-5 4-5-1l1-6q1-5 4-5ZM6 11h4m-2-2v4m7-1h.1m2.8-2h.1",
 save:"M4 3h13l4 4v13q0 1-1 1H4q-1 0-1-1V4q0-1 1-1ZM8 3v6h8V3M7 21v-8h10v8",
 settings:"M10 2h4l.5 2.4 2 .9 2.3-1.1 2.1 3.5-2 1.8v4.7l2 1.8-2.1 3.5-2.3-1.1-2 .9L14 22h-4l-.5-2.7-2-.9-2.3 1.1L3.1 16l2-1.8V9.5l-2-1.8 2.1-3.5 2.3 1.1 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
 plus:"M12 5v14M5 12h14",back:"m15 6-6 6 6 6",next:"m9 6 6 6-6 6",
 play:"M6 4v16l13-8Z",folder:"M2 7V5q0-1 1-1h6l3 3h9q1 0 1 1v11H2ZM2 10h20",
 heart:"M12 21 3 12C-2 4 8 0 12 7c4-7 14-3 9 5Z",pause:"M9 5v14M15 5v14",
 keys:"M2 5h20v14H2zM5 9h.1M8.5 9h.1M12 9h.1M15.5 9h.1M19 9h.1M5 12h.1M8.5 12h.1M12 12h.1M15.5 12h.1M19 12h.1M8 15h8",
 full:"M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",more:"M5 12h.1m6.8 0h.1m6.9 0h.1",
 down:"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",up:"M12 16V4M7 9l5-5 5 5M4 16v5h16v-5",
 photo:"M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
 remove:"M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 5v6m4-6v6",
 edit:"M3 21l5-1L21 7l-4-4L4 16Zm11-15 4 4",
 restart:"M4 4v6h6M4 10a8.6 8.6 0 1 1 1 7",close:"M6 6l12 12M6 18 18 6",
 clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
 check:"M4 12l5 5L20 6",list:"M9 6h12M9 12h12M9 18h12M3 6h.5M3 12h.5M3 18h.5",
 audio:"M3 9h4l6-5v16l-6-5H3zM17 8q4 4 0 8m3-11q6 7 0 14"
}
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[n]+'"/></svg>'
function machine(s){
 const gb=(color,move)=>'<g transform="'+move+'"><path fill="'+color+'" d="M56 19h88q8 0 8 8v116q0 37-34 37H56q-8 0-8-8V27q0-8 8-8"/><rect x="57" y="34" width="86" height="72" rx="8" fill="#263346"/><rect x="70" y="43" width="60" height="52" rx="2" fill="'+(s==="gb"?"#a8b86c":"#87c6c1")+'"/><path fill="#fff3" d="M70 43h38L70 78Z"/><path fill="#1e2939" d="M69 119h10v11h10v9H79v11H69v-11H59v-9h10Z"/><g fill="'+(s==="gb"?"#a4255b":"#293043")+'"><circle cx="116" cy="139" r="8"/><circle cx="135" cy="128" r="8"/></g><path stroke="#45435988" stroke-width="4" d="m83 163 9-4m6 4 9-4m13-1 5 10m1-14 5 10m1-14 5 10"/></g>'
 const n64='<g transform="rotate(-8,100,100)"><path fill="#383949" d="M12 125V98l25-46q4-7 12-7h102q8 0 12 7l25 46v27l-12 17H24Z"/><path fill="#595b6b" d="m12 98 25-46q4-7 12-7h102q8 0 12 7l25 46-33 10H45Z"/><rect x="49" y="61" width="102" height="9" rx="4" fill="#171a27"/><path fill="#20222e" d="M12 113h176v18q0 17-17 17H29q-17 0-17-17Z"/>'+[30,60,140,170].map(x=>'<circle cx="'+x+'" cy="127" r="11" fill="#babac2"/><circle cx="'+x+'" cy="127" r="7" fill="#343446"/>').join("")+'<path fill="#0c101b" d="M75 100h50v51H75Z"/><path fill="#73cf61" d="M89 133v-22h7l8 11v-11h7v22h-7l-8-12v12Z"/><path fill="#f3cf36" d="m89 111 5-4h7l-5 4zm15 0 5-4h7l-5 4Z"/><path fill="#4874e3" d="m111 111 5-4v22l-5 4Z"/><circle cx="100" cy="142" r="2.6" fill="#fa6654"/></g>'
 const gba='<g transform="rotate(-8,100,100)"><rect x="5" y="46" width="190" height="108" rx="40" fill="#7064d1"/><rect x="43" y="52" width="115" height="96" rx="14" fill="#242944"/><path fill="#85c8cd" d="M51 64h99v67H51z"/><path fill="#fff3" d="M51 64h63l-63 56Z"/><g fill="#e1dfec"><path d="M20 78h8v10h10v8H28v10h-8V96H10v-8h10Z"/><circle cx="168" cy="100" r="7"/><circle cx="182" cy="89" r="7"/></g></g>'
 return '<svg class="machine" viewBox="0 0 200 200">'+(s==="all"?gb("#9dd2cb","translate(-28 8) rotate(-17 100 100)")+gb("#ffcf3d","translate(27 4) rotate(15 100 100)"):s==="n64"?n64:s==="gba"?gba:gb(s==="gbc"?"#2bb89c":"#cccad0","rotate(-9 100 100)"))+'</svg>'
}
