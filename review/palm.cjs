const fs=require('fs'),f='gameplay/gameplay-levels.js';
let s=fs.readFileSync(f,'utf8').replace("hand: 'assets/art/ui/home/tool-hand.webp'","hand: 'assets/art/ui/combat/hand.webp'").replace("'assets/art/ui/home/part-0.webp'","'assets/art/ui/combat/hand.webp'");
s=s.replace('  function toolTreeHtml(key) {',`  function palmPreview(){
    const m=computeToolMods('hand');
    const style=[
      '--cycle:'+ (3/m.moveMul)+'s',
      '--reach:'+(68+m.radiusAdd*2)+'px',
      '--guard:'+(1-m.wrongMul),
      '--safe-zone:'+(72*m.accMul)+'px',
      '--pulse:'+m.shockRadius*2+'px',
      '--stun:'+m.shockSeconds+'s'
    ].join(';');
    return \`<div class="preview-action demo-hand" aria-hidden="true" style="\${style}">
      <div class="palm-radius"></div>
      \${m.wrongMul<1?'<div class="palm-guard">✚</div>':''}
      \${m.shockRadius?'<div class="palm-pulse"></div><img alt="" class="stunned-bug" src="assets/art/ui/book/bug-stamp.webp">':''}
      <img class="demo-bug" alt="" src="assets/art/ui/book/bug-stamp.webp">
      <img class="display-tool" alt="" src="\${HAND_ICON_PATH}">
    </div>\`;
  }
  function toolTreeHtml(key) {`.replace('HAND_ICON_PATH','shelfArt.hand'));
s=s.replace('      <div class="preview-action demo-${key}"','      ${key==="hand"?palmPreview():`<div class="preview-action demo-${key}"').replace('<i></i></div>\n      </div>\n      <div class="repair">','<i></i></div>`}\n      </div>\n      <div class="repair">');
fs.writeFileSync(f,s)
