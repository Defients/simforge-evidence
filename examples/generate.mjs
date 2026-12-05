// Toy two-seat contest with deterministic, disclosed seat advantage.
// No game state, policies or private data from any other project.
function random(seed) {
  let x=seed>>>0;
  return ()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
}
const rand=random(42);
for(let i=0;i<150;i++){
  const noise=rand()-0.5;
  for(let leg=0;leg<2;leg++){
    const first=leg?"balanced":"stronger", second=leg?"stronger":"balanced";
    const margin=(first==="stronger"?0.6:-0.6)+0.18+noise;
    console.log(JSON.stringify({schemaVersion:1,studyId:"toy-study",executionId:`game-${i}-${leg}`,blockId:`block-${i}`,engineBuild:"toy-1",rulesBuild:"toy-rules-1",design:"matched-input",seat1:first,seat2:second,inputId:`scenario-${i}`,outcome:margin>0?"seat1":"seat2"}));
  }
}

