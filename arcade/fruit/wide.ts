export const landscape=`@media(min-width:620px) and (min-aspect-ratio:117/100){
  main {--rail:min(31vw,max(194px,23vw));display:block;padding:0}
  header,footer,#play {position:absolute;width:calc(var(--rail) - 20px);margin:0}
  header {top:12px;left:12px;height:auto;gap:5px;flex-wrap:wrap}
  .stat {padding-inline:4px;font-size:18px;min-width:57px;text-align:center}
  .stat small {font-size:9px;letter-spacing:0}
  #pause {width:40px;height:40px;min-width:40px;padding:7px}
  #play {left:12px;top:70px;bottom:78px;align-items:flex-start}
  #mode,#badge {max-width:60%}
  #hint,#guide {top:55%;width:100%;max-width:100%;padding:10px;font-size:14px}
  #guide {max-height:100%;overflow-y:auto;pointer-events:auto;touch-action:pan-y}
  #lessonBar {gap:4px}
  #lessonProgress,#skip {font-size:13px;padding-inline:8px}
  footer {right:12px;top:50%;transform:translateY(-50%);max-height:96%;overflow-y:auto;padding:6px 1px 12px}
  #tools,#selection .row {flex-direction:column}
  #tools .power,#selection button {width:100%;flex:auto}
  #ladder {height:34px}
}
`;
