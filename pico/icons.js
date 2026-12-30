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
 disk:"M3 13h18v7H3zM3 13l3-9h12l3 9M7 16.5h.1M12 16.5h5",
 photo:"M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
 remove:"M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 5v6m4-6v6",
 edit:"M3 21l5-1L21 7l-4-4L4 16Zm11-15 4 4",
 restart:"M4 4v6h6M4 10a8.6 8.6 0 1 1 1 7",close:"M6 6l12 12M6 18 18 6",
 clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
 check:"M4 12l5 5L20 6",list:"M9 6h12M9 12h12M9 18h12M3 6h.5M3 12h.5M3 18h.5",
 audio:"M3 9h4l6-5v16l-6-5H3zM17 8q4 4 0 8m3-11q6 7 0 14"
}
const icon=n=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[n]+'"/></svg>'
function machine(system){
 const render=(name,className)=>'<img class="'+className+'" alt="" draggable="false" src="'+consoleImages[name]+'">'
 if(system!=="all")return render(system,"machine")
 return '<span class="machine machineFamily" aria-hidden="true">'+render("gb","original")+render("gbc","color")+'</span>'
}
