// Portraits in a 200-unit circle. All poses depend on absolute narration time.
const pace = look => ({calm:.55, lively:1.65, still:0}[look.motion] ?? 1);
export function portrait(c, model, accent, time, mouth, look={}) {
  if (model === "bot") look = {};
  time *= pace(look);
  const hair = look.hair_color || "#20192e";
  const frames = look.frames || "#20192e";
  const dark = "#20192E", white = "#fff9e8", skin = look.skin || "#ffb676";
  c.lineJoin = c.lineCap = "round";
  function paint(fill, width = 5, edge = dark) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (width) { c.lineWidth = width; c.strokeStyle = edge; c.stroke(); }
  }
  function ellipse(x,y,a,b,color,w) {
    c.beginPath(); c.ellipse(x,y,a,b,0,0,Math.PI*2); paint(color,w);
  }
  function rect(x,y,w,h,r,color,stroke) {
    c.beginPath(); c.roundRect(x,y,w,h,r); paint(color,stroke);
  }
  function line(d,w=5,col=dark) {
    c.lineWidth=w; c.strokeStyle=col; c.stroke(new Path2D(d));
  }
  const open = mouth?.open || 0, wide = mouth?.wide || .5;
  const blink = Math.abs((time+.79)%3.18-1.59)<.067;
  const sway = Math.sin(3.4*time);
  const bot = model === "bot";
  ellipse(0,4,97,97,dark,0);
  ellipse(0,0,96,96,accent,7);
  c.save();
  c.clip();
  c.translate(0, 1.7*sway-3*open);
  rect(-68,53,136,79,40,bot ? white : (look.shirt || "#7058f5"));
  if (bot) {
    rect(-27,69,54,15,6,dark,2);
    rect(-23,73,6+40*open,7,3,accent,0);
  } else {
    if (look.outfit === "hoodie") {
      rect(-55,51,110,26,13,look.shirt || "#7058f5",5);
      line("M-17 70v19M17 70v19",4,white);
    } else if (look.outfit === "jacket") {
      line("M-30 55L0 99L30 55",14,white);
      line("M-40 61L-16 94M40 61L16 94",4);
    }
    line("M-30 56 Q-23 86 24 58",7);
    line("M-26 60 Q-21 75 18 61",4,white);
    line("M-42 82V99 M42 82V99");
    rect(-16,37,35,28,12,skin);
  }
  c.rotate(.05*sway-.04*open);
  if (bot) {
    line("M0 -56V-74",6);
    ellipse(0,-76,8,8,"#ff614e",4);
    rect(-79,-24,158,48,17,accent);
    rect(-68,-55,136,111,39,white);
    rect(-57,-42,114,86,28,dark,1);
    for (const x of [-24,24]) ellipse(x,-12,9,blink ? 1 : 14,accent,0);
    if (open>.09) ellipse(0,20,9+9*wide,2+9*open,white,0);
    else line("M-13 15Q0 26 13 15",5,white);
  } else {
    for (const x of [-54,54]) ellipse(x,9,13,15,skin,5);
    rect(-51,-60,106,118,45,skin);
    if (look.hair === "curls") {
      for (const [x,y] of [[-48,-32],[-41,-53],[-22,-66],[0,-62],[20,-67],[38,-55],[49,-36]])
        ellipse(x,y,17,17,hair,0);
      line("M-29 -69q7 -9 14 -2M12 -68q7 -9 14 -2",4,white);
    } else if (look.hair === "crop") {
      line("M-46 -16Q-56 -57 -21 -58H29Q57 -57 50 -16",12,hair);
      line("M-35 -47H39",15,hair);
    } else if (look.hair !== "bald") {
      line("M-42 -8L-49 -35Q-55 -61 -26 -59Q-11 -86 8 -65Q43 -89 48 -51Q67 -43 49 -23",19,hair);
      line("M-45 -20Q-29 -23 -20 -42Q18 -27 48 -41",16,hair);
      line("M-29 -57Q-17 -71 -6 -57M6 -60Q22 -72 33 -64",5,"#ffffff44");
    }
    for(const x of [-22,28]) {
      if (look.glasses==="none") ellipse(x,0,14,17,white,2);
      else {
        if (look.glasses==="square") rect(x-22,-19,44,38,9,white,0);
        else ellipse(x,0,22,22,white,0);
        c.lineWidth=5; c.strokeStyle=frames; c.stroke();
      }
      if(blink) line("M"+(x-7)+" 0h14",4);
      else {
        ellipse(x+4,0,7,11,dark,0);
        ellipse(x+6,-4,2.6,3,white,0);
      }
      const lift = look.expression==="surprised" || (look.expression==="curious" && x>0);
      line("M"+(x-10)+" "+(lift?-34:-27)+(look.expression==="serious" ? "l18 0" : "q9 -5 18 -2"),4);

    }
    if (look.glasses!=="none") line("M0 0H5",4,frames);
    line("M4 10l5 9h-7",3);
    if(open>.08){
      ellipse(5,36,10+7*wide,3+10*open,dark,2);
      ellipse(5,38+4*open,8,open*4,"#ff786b",0);
    } else if (look.expression==="surprised") ellipse(5,35,7,9,dark,0);
    else if (look.expression==="serious") line("M-6 36H16",4);
    else if (look.expression==="curious") line("M-6 37Q7 39 15 31",4);
    else line("M-8 32Q6 44 19 31",4);
    line("M-7 50Q5 54 14 50",4);
  }
  c.restore();
}

// A larger speaking pose leaves the right half of the stage for choices.
export function explain(c, model, accent, time, mouth, progress, look={}) {
  const bot = model === "bot";
  const ink = "#20192e", sleeve = bot ? "#fff9e8" : (look.shirt || "#7058f5");
  const skin = bot ? accent : (look.skin || "#ffb676");
  c.save();
  c.translate(221, 927 + Math.max(0,1-progress*7)**3 * 380);
  c.scale(1.74,1.74);
  c.lineWidth=6; c.lineJoin=c.lineCap="round"; c.strokeStyle=ink;
  function shape(d,color){
    const p=new Path2D(d);
    c.fillStyle=color; c.fill(p); c.stroke(p);
  }
  shape("M-79 88 Q-126 130 -85 181 L-47 150Z",sleeve);
  shape("M-74 124 Q-81 182 -100 147 Q-104 126 -87 121Z",skin);
  shape("M-88 172 L-76 87Q-73 58 -38 55H39Q67 53 81 92L90 172Z",sleeve);
  shape("M-28 94H27L27 113H-28Z",accent);
  c.save();
  c.translate(62,98);
  c.rotate(pace(look) ? -.98+1.01*progress+.11*Math.sin(9*time*pace(look)) : -.45);
  shape("M2 -24L51 -18L46 19L0 23",sleeve);
  shape("M47 -13L76 -9L85 -17Q93 -26 96 -14L93 -7L119 -7Q136 0 118 7L103 8Q102 25 81 20L48 15Z",skin);
  c.restore();
  c.translate(0,-19);
  portrait(c,model,accent,time,mouth,look);
  c.restore();
}
