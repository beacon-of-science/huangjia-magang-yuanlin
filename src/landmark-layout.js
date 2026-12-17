const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))

// Separating axes of a segment and a rectangle: x, y and the segment normal.
function crossesBox({x,y,u,v},{left,right,top,bottom}){
  if(Math.max(x,u)<left-2||Math.min(x,u)>right+2||Math.max(y,v)<top-2||Math.min(y,v)>bottom+2)return false
  const dx=u-x,dy=v-y
  return Math.abs((left+right-2*x)*dy-(top+bottom-2*y)*dx)<=Math.abs(dy)*(right-left+4)+Math.abs(dx)*(bottom-top+4)
}

function side({x,y,u,v},a,b){return (u-x)*(b-y)-(v-y)*(a-x)}
function crosses(a,b){
  return side(a,b.x,b.y)*side(a,b.u,b.v)<0&&side(b,a.x,a.y)*side(b,a.u,a.v)<0
}

export function labelLayout(width,height,obstacles,anchors=[],reach=100){
  const boxes=obstacles.slice(),lines=[]
  function place(x,y,w,h){
    if(x<3||y<3||x>width-3||y>height-3||w>width-10||h>height-10)return
    let best,score=Infinity
    function tryBox(cx,cy,bias){
      const left=Math.round(clamp(cx-w/2,5,width-w-5)),top=Math.round(clamp(cy-h/2,5,height-h-5))
      const right=left+w,bottom=top+h
      const u=clamp(x,left,right),v=clamp(y,top,bottom)
      const d=Math.hypot(u-x,v-y)
      if(d<8||d>reach||d+bias>=score)return
      for(const b of boxes)if(left<b.right+5&&right>b.left-5&&top<b.bottom+4&&bottom>b.top-4)return
      const box={left,right,top,bottom},line={x,y,u,v}
      let cost=d+bias
      for(const old of lines){
        if(crossesBox(old,box))return
        if(crosses(old,line))cost+=55
      }
      for(let i=0;i<boxes.length;i++){
        const b=boxes[i]
        if(!crossesBox(line,b))continue
        // A facade can project onto the player's silhouette or under a HUD control.
        if(i>=obstacles.length||x<b.left-2||x>b.right+2||y<b.top-2||y>b.bottom+2)return
      }
      for(const p of anchors){
        if(p.x>left-4&&p.x<right+4&&p.y>top-4&&p.y<bottom+4)cost+=reach
      }
      if(cost<score){best={box,line};score=cost}
    }
    // Try the near edge first, then fan out on both sides of each row.
    for(let gap=12;gap<=reach&&gap-1<score;gap+=Math.min(h+5,24)){
      const dy=h/2+gap,dx=w/2+gap
      for(const sign of [-1,1]){
        const sy=y+sign*dy,sx=x+sign*dx,bias=sign<0?0:3
        tryBox(x,sy,bias)
        if(score<=12)break
        tryBox(x-w/2+8,sy,bias+2);tryBox(x+w/2-8,sy,bias+2)
        tryBox(sx,y,5);tryBox(sx,y-dy,6);tryBox(sx,y+dy,6)
      }
    }
    if(best){boxes.push(best.box);lines.push(best.line)}
    return best
  }
  return place
}

export function measureLabels(items){
  for(const {btn} of items)btn.hidden=false
  for(const item of items){item.w=item.btn.offsetWidth;item.h=item.btn.offsetHeight}
}

export function paintLabel(item,position){
  const {btn}=item
  if(!position){if(!btn.hidden)btn.hidden=true;return}
  const {box:{left,top},line:{x,y,u,v}}=position
  const last=item.drawn
  if(btn.hidden)btn.hidden=false
  if(last&&last.box.left===left&&last.box.top===top&&Math.abs(x-last.line.x)<.25&&Math.abs(y-last.line.y)<.25&&
    Math.abs(u-last.line.u)<.25&&Math.abs(v-last.line.v)<.25)return
  item.drawn=position
  const s=btn.style
  s.transform=`translate(${left}px,${top}px)`
  s.setProperty('--tip-x',`${x-left-1}px`);s.setProperty('--tip-y',`${y-top-1}px`)
  s.setProperty('--length',`${Math.hypot(u-x,v-y)}px`)
  s.setProperty('--angle',`${Math.atan2(v-y,u-x)}rad`)
}
