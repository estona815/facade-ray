"use strict";

(() => {
  const { limits, presets, evaluate } = window.FacadeRay;
  const el = id => document.getElementById(id);
  const svgNamespace = "http://www.w3.org/2000/svg";
  const precision = (n, digits = 3) => n.toFixed(digits);
  const titles = {
    reaches_eye: "Ray reaches the eye", misses_glazing: "Ray misses the glazing",
    blocked_incoming: "Screen blocks the incoming ray", blocked_outgoing: "Screen blocks the reflected ray"
  };
  const labels = {
    distance: "Eye distance", eye: "Eye height", paneBottom: "Glazing base", paneTop: "Glazing top",
    screenDistance: "Screen distance", screenHeight: "Screen height"
  };
  for (const [key, label] of Object.entries(labels)) {
    const field = document.createElement("div");
    field.className = "field";
    const caption = document.createElement("label");
    caption.htmlFor = key;
    caption.textContent = label + " ";
    const unit = document.createElement("span");
    unit.textContent = "m";
    caption.append(unit);
    const input = document.createElement("input");
    Object.assign(input, { id: key, type: "number", step: "any", min: limits[key][0], max: limits[key][1] });
    input.setAttribute("aria-describedby", key + "-error");
    const error = document.createElement("small");
    error.id = key + "-error";
    field.append(caption, input, error);
    el(key.startsWith("screen") ? "screen-fields" : "main-fields").append(field);
  }

  function currentInput() {
    const input = { screenEnabled: el("screenEnabled").checked };
    for (const key of Object.keys(limits)) input[key] = el(key).valueAsNumber;
    return input;
  }

  function graph(input, result) {
    const svg = el("diagram");
    const width = Math.max(250, svg.clientWidth);
    const height = Math.max(190, svg.clientHeight);
    svg.replaceChildren();
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    function shape(type, attrs = {}, value = "", parent = svg) {
      const elem = document.createElementNS(svgNamespace, type);
      for (const [name, val] of Object.entries(attrs)) elem.setAttribute(name, val);
      if (value) elem.textContent = value;
      parent.append(elem);
      return elem;
    }
    shape("title", { id: "figure-title" }, "Section through glazing, ray and observer");
    shape("desc", { id: "figure-description" }, result.valid ?
      titles[result.status] + ". Required reflection height " + precision(result.reflectionHeight) + " metres. Both axes use the same scale." :
      "Diagram unavailable until all geometry inputs are valid.");
    if (!result.valid) {
      shape("text", { x: width / 2, y: height / 2, "text-anchor": "middle", fill: "#52685f", "font-size": 14 }, "Waiting for valid geometry");
      return;
    }

    const { distance, eye, paneBottom, paneTop, screenEnabled, screenDistance, screenHeight } = input;
    const { reflectionHeight: bounce, slope, status } = result;
    const edgeX = distance * 1.12;
    const topY = Math.max(paneTop, bounce + edgeX * slope, screenEnabled ? screenHeight : 0, eye) * 1.05;
    const bottom = height - 32;
    const margin = width < 400 ? 30 : 46;
    const scale = Math.min((width - 2 * margin - 13) / edgeX, (bottom - 22) / topY);
    const origin = Math.max(margin, (width - edgeX * scale) / 2);
    const px = x => origin + x * scale;
    const py = y => bottom - y * scale;
    const text = (x, y, value, extra = {}) => shape("text", {
      x, y, fill: "#38544d", "font-family": "system-ui, sans-serif", "font-size": 11,
      "paint-order": "stroke", stroke: "#eef4ed", "stroke-width": 3, "stroke-linejoin": "round", ...extra
    }, value);
    const line = (x1,y1,x2,y2,attrs) => shape("line",{ x1,y1,x2,y2,...attrs });
    const defs = shape("defs");
    for (const [mark,color] of [["sun","#a15a17"],["eye","#1d7067"]]) {
      const marker = shape("marker",{ id:"ray-arrow-"+mark, viewBox:"0 0 8 8", refX:6, refY:4, markerWidth:4, markerHeight:4, orient:"auto" },"",defs);
      shape("path",{d:"M0 0 L8 4 L0 8 Z",fill:color},"",marker);
    }
    // Select one grid step for both axes so the background stays square.
    const roughStep = 34 / scale;
    const magnitude = 10 ** Math.floor(Math.log10(roughStep));
    const step = magnitude * [1,2,5,10].find(n => n * magnitude >= roughStep);
    for (let n = 0; py(n * step) >= 9; n++) {
      const y = py(n * step);
      line(0,y,width,y,{stroke:"#d7e3d8","stroke-width":1});
      if (n > 0) text(7,y-3,Number((n*step).toPrecision(5)).toString(),{fill:"#556d61","font-size":10});
    }
    const firstN = Math.ceil(-origin / (scale * step));
    for (let n=firstN;px(n*step)<width;n++) line(px(n*step),0,px(n*step),bottom,{stroke:"#d7e3d8","stroke-width":1});
    shape("rect",{ x:0,y:bottom,width,height:height-bottom,fill:"#dfe8d9" });
    line(0,bottom,width,bottom,{stroke:"#738473","stroke-width":1.3});
    const wallTop = Math.min(topY,paneTop + Math.max(0.5,step*0.35));
    shape("rect",{x:origin-10,y:py(wallTop),width:10,height:bottom-py(wallTop),fill:"#b0bfb2",stroke:"#87978b"});
    line(origin,py(paneBottom),origin,py(paneTop),{stroke:"#28666b","stroke-width":7});
    for (const y of [paneBottom,paneTop]) line(origin-4,py(y),origin+4,py(y),{stroke:"#183c40","stroke-width":1.5});
    if (screenEnabled) {
      shape("rect",{x:px(screenDistance)-3,y:py(screenHeight),width:6,height:bottom-py(screenHeight),fill:"#796a66",stroke:"#574d49"});
    }

    function path(x1,y1,x2,y2,style) {
      const projected = style === "projected";
      const color = projected ? "#687970" : style === "sun" ? "#a15a17" : "#1d7067";
      const attrs = {stroke:color,"stroke-width":projected ? 1.6 : 2.7};
      if (projected) attrs["stroke-dasharray"] = "5 4";
      line(px(x1),py(y1),px(x2),py(y2),attrs);
      if (!projected && Math.hypot(x2-x1,y2-y1)*scale > 26) {
        const mx = (x1+x2)/2, my = (y1+y2)/2;
        line(px(mx-(x2-x1)*0.015),py(my-(y2-y1)*0.015),px(mx),py(my),{...attrs,"marker-end":"url(#ray-arrow-"+style+")"});
      }
    }
    const start = bounce+edgeX*slope;
    if (status === "misses_glazing") {
      path(edgeX,start,0,bounce,"projected");
      path(0,bounce,distance,eye,"projected");
    } else if (status === "blocked_incoming") {
      path(edgeX,start,screenDistance,result.incomingHeight,"sun");
      path(screenDistance,result.incomingHeight,0,bounce,"projected");
      path(0,bounce,distance,eye,"projected");
    } else {
      path(edgeX,start,0,bounce,"sun");
      if (status === "blocked_outgoing") {
        path(0,bounce,screenDistance,result.outgoingHeight,"eye");
        path(screenDistance,result.outgoingHeight,distance,eye,"projected");
      } else path(0,bounce,distance,eye,"eye");
    }
    const reachedFacade = status !== "misses_glazing" && status !== "blocked_incoming";
    shape("circle",{cx:origin,cy:py(bounce),r:4,fill:reachedFacade?"#285b52":"#eef4ed",stroke:reachedFacade?"#153d38":"#687970","stroke-width":1.8});
    if (status.startsWith("blocked")) {
      const y = status === "blocked_incoming" ? result.incomingHeight : result.outgoingHeight;
      shape("circle",{cx:px(screenDistance),cy:py(y),r:4.3,stroke:"#753e28",fill:"#f7c481","stroke-width":2});
    }
    line(px(distance),py(eye),px(distance),bottom,{stroke:"#50645c","stroke-dasharray":"3 3"});
    shape("circle",{cx:px(distance),cy:py(eye),r:4,fill:"#fff",stroke:"#244c45","stroke-width":2.2});
    // Keep the same scale. Move only the labels when the section is narrow.
    const compact = px(distance) - origin < 86;
    const glassY = Math.min(bottom-6,Math.max(13,py(paneTop)-7));
    const distanceLabel = Number(distance.toFixed(3)) + " m";
    if (compact) {
      text(px(distance)+9,py(eye)-6,"Eye");
      text(origin-15,glassY,"Glazing",{"text-anchor":"end"});
      for (const x of [origin,px(distance)]) line(x,bottom,x,bottom+6,{stroke:"#50645c"});
      text(origin-4,bottom+19,"0 m",{"text-anchor":"end"});
      text(px(distance)+4,bottom+19,distanceLabel);
    } else {
      text(px(distance),py(eye)-9,"Eye",{"text-anchor":"middle"});
      text(origin+8,glassY,"Glazing");
      text(origin,bottom+17,"0 m",{"text-anchor":"middle"});
      text(px(distance),bottom+17,distanceLabel,{"text-anchor":"middle"});
    }
  }

  function edgeGap(input, result) {
    // Follow the physical path only up to the first obstruction.
    const incoming = result.status === "blocked_incoming";
    const height = incoming ? result.incomingHeight : result.outgoingHeight;
    const leg = incoming ? "Incoming ray" : "Reflected ray";
    const delta = height - input.screenHeight;
    // The model treats contact within 1e-10 m as blocked.
    if (Math.abs(delta) <= 1e-10) return leg + " touches the screen edge (blocked).";
    const mm = Math.abs(delta) * 1000;
    const amount = mm < 0.001 ? "less than 0.001" : String(Number(mm.toFixed(3)));
    return leg + " is " + amount + " mm " + (delta > 0 ? "above" : "below") + " the screen top.";
  }

  function intervalDigits(lo, hi) {
    for (let digits = 5; digits < 12; digits++) {
      if (precision(lo, digits) !== precision(hi, digits)) return digits;
    }
    return 12;
  }

  const comparison = document.createElement('details');
  comparison.id = 'compareEyes';
  comparison.style.cssText = 'margin:16px 20px;padding:14px;background:#eef4ed;color:#193d33;border-radius:10px;line-height:1.55;font-size:14px;overflow-wrap:anywhere';
  comparison.innerHTML = '<summary style="font-weight:700;cursor:pointer">Compare two eye heights</summary>'+
    '<p>Hold the wall and distances fixed. Test the whole 0° to 85° range, not just the selected ray.</p>'+
    '<label for="otherEye">Second eye height (m)</label><input id="otherEye" type="number" min="0.1" max="5" step="any" value="1.8">'+
    '<div role="status"><p id="drawnEye"></p><p id="secondEye"></p><p id="bothEyes" style="font-weight:700"></p></div>'+
    '<div class="presets"><button type="button" id="swapEyes">Swap eye heights</button>'+
    '<button type="button" id="applyHeight">Apply height</button></div>'+
    '<p>Minimum screen heights use 1 cm steps. Touching the edge blocks a ray. This compares two points in an ideal section only.</p>';
  el('edges').after(comparison);
  function eyeSummary(input, eye) {
    const scene = {...input, eye};
    const result = evaluate(scene);
    if (!result.angleBand) return {min:0, text:eye+' m · No ray meets the pane even without a screen.'};
    // At the highest possible angle the returning ray crosses the screen
    // at its highest point. Search the same model on whole centimetres.
    let lo = -1, hi = 3500;
    while (hi-lo > 1) {
      const mid = Math.floor((hi+lo)/2);
      if (evaluate({...scene,screenHeight:mid/100}).visibleBand) lo=mid;
      else hi=mid;
    }
    return {min:hi, text:eye+' m · '+(result.visibleBand?'Some rays get through.':'All paths blocked.')+
      ' Minimum to block all: '+(hi/100).toFixed(2)+' m.'};
  }
  function compareEyes(input,result) {
    comparison.hidden = !input.screenEnabled || !result.valid;
    const second=el('otherEye').valueAsNumber;
    const bad=!Number.isFinite(second)||second<0.1||second>5;
    el('otherEye').setAttribute('aria-invalid',String(bad));
    el('swapEyes').disabled=bad||comparison.hidden;
    const button=el('applyHeight');
    button.disabled=true;
    button.onclick=null;
    button.textContent='Apply height';
    for(const id of ['drawnEye','secondEye','bothEyes'])el(id).textContent='';
    if(comparison.hidden)return;
    if(bad){el('bothEyes').textContent='Enter a second eye height from 0.1 to 5 m.';return}
    const a=eyeSummary(input,input.eye), b=eyeSummary(input,second);
    el('drawnEye').textContent='Diagram · '+a.text;
    el('secondEye').textContent='Comparison · '+b.text;
    const target=Math.max(a.min,b.min);
    if(!target){el('bothEyes').textContent='Neither point has a path to block.';return}
    const value=(target/100).toFixed(2);
    el('bothEyes').textContent='Minimum for both points · '+value+' m';
    button.textContent='Set screen to '+value+' m';
    button.disabled=input.screenHeight===target/100;
    button.onclick=()=>{el('screenHeight').value=value;render()};
  }
  el('otherEye').addEventListener('input',()=>{const input=currentInput();compareEyes(input,evaluate(input))});
  el('swapEyes').onclick=()=>{
    const previous=el('eye').value;
    el('eye').value=el('otherEye').value;
    el('otherEye').value=previous;
    render();
  };
  const walk = document.createElement('details');
  walk.id='walk';
  walk.style.cssText=comparison.style.cssText+';background:#fff4d9;color:#513914';
  walk.innerHTML='<summary style="font-weight:700;cursor:pointer">What if the pedestrian moves farther away?</summary>'+
    '<p>Start at the distance in the diagram. Include every eye height between the two values in Compare two eye heights.</p>'+
    '<label for="far">Far edge from wall (m)</label><input id="far" type="number" step="any" max="30" value="12">'+
    '<div role="status"><p id="walkSpan"></p><p id="walkRay"></p><p id="walkNet" style="font-weight:700"></p></div>'+
    '<button type="button" id="traceFar">Trace exact far ray</button> <button type="button" hidden id="restoreNear">Restore start</button>'+
    '<p id="traceNote">The angle shown is rounded. Trace with the full value to avoid missing the edge.</p>'+
    '<button id="walkApply" type="button">Apply height</button>'+
    '<p>Why the far edge? A higher eye or a longer distance can only raise the highest return path at the screen, until the glass limits it. Eyes above the glass have no path here. Tracing moves the diagram to the far edge. Restore start returns to the original distance, angle and eye heights, keeping the adjusted height. If the new screen position is at or beyond the start, the original screen position returns too.</p>'+
    '<small>Ideal 2D geometry, 0° to 85°. Screen heights rounded up to centimetres. No allowance for installation error or brightness.</small>';
  comparison.after(walk);
  function walkingRange(input,second,far){
    // At wall height y the returning leg crosses at y - (y-eye)*screenDistance/d.
    // Its maximum is min(top - (top-eye)*s/d, eye + (d-s)*tan(85°)).
    // Both terms are nondecreasing in d and eye for eye <= top and d > s.
    const lower=Math.min(input.eye,second);
    const eye=Math.min(input.paneTop,Math.max(input.eye,second));
    if(eye<lower)return null;
    const scene={...input,eye,distance:far};
    const band=evaluate(scene).angleBand;
    if(!band)return null;
    const angle=band[1];
    const hit=evaluate({...scene,angle});
    return {eye,angle,cross:hit.outgoingHeight,open:hit.status==='reaches_eye',cm:eyeSummary(scene,eye).min};
  }
  let start=null;
  let originalScreen;
  // Keep the scene and its exact floating-point angles in this history entry only.
  const fields=[...Object.keys(limits),'otherEye','far'];
  window.addEventListener('pagehide',()=>{
    const scene={
      values:fields.map(id=>el(id).value), enabled:el('screenEnabled').checked,
      compare:comparison.open, walk:walk.open, start, originalScreen
    };
    try { history.replaceState({...history.state,facadeV1:scene},''); }
    catch { /* Restoring form values still requires a fresh render. */ }
  });
  window.addEventListener('pageshow',()=>{
    const scene=history.state?.facadeV1;
    // Browser form restoration can run after pageshow.
    setTimeout(()=>{
      if(scene && scene.values.length===fields.length){
        fields.forEach((id,i)=>{el(id).value=scene.values[i]});
        el('screenEnabled').checked=scene.enabled;
        comparison.open=scene.compare;
        walk.open=scene.walk;
        start=scene.start;
        originalScreen=scene.originalScreen;
      }
      render();
    },0);
  });
  el('restoreNear').onclick=()=>{
    if(!start)return;
    if(el('screenDistance').valueAsNumber>=Number(start.distance))
      el('screenDistance').value=originalScreen;
    for(const [id,value] of Object.entries(start))el(id).value=value;
    start=null;
    render();
  };
  function showWalk(){
    const trace=el('traceFar');
    trace.hidden=true;
    trace.onclick=null;
    el('restoreNear').hidden=!start;
    el('restoreNear').textContent=start && el('screenDistance').valueAsNumber>=Number(start.distance)
      ? 'Restore start and screen position ('+originalScreen+' m)' : 'Restore start';
    el('traceNote').hidden=true;
    const input=currentInput(),second=el('otherEye').valueAsNumber,far=el('far').valueAsNumber;
    walk.hidden=comparison.hidden;
    for(const id of ['walkSpan','walkRay','walkNet'])el(id).textContent='';
    const button=el('walkApply');
    button.hidden=true;button.onclick=null;
    if(walk.hidden)return;
    el('far').min=input.distance;
    const bad=!Number.isFinite(far)||far<input.distance||far>30;
    el('far').setAttribute('aria-invalid',String(bad));
    if(!(second>=0.1&&second<=5)){el('walkNet').textContent='Check the second eye height above.';return}
    if(bad){el('walkNet').textContent='Enter a far edge from '+input.distance+' to 30 m.';return}
    const r=walkingRange(input,second,far);
    el('walkSpan').textContent='Distance '+input.distance+'–'+far+' m · Eyes '+Math.min(input.eye,second)+'–'+Math.max(input.eye,second)+' m';
    if(!r){el('walkNet').textContent='No path meets the glass anywhere in this range.';return}
    el('walkRay').textContent='Highest crossing at the screen ≈ '+r.cross.toFixed(4)+' m. At '+far+' m from the wall with eye height '+r.eye+' m and sun angle ≈ '+r.angle.toFixed(5)+'°.';
    trace.hidden=false;
    el('traceNote').hidden=false;
    trace.onclick=()=>{
      if(!start)originalScreen=el('screenDistance').value;
      if(!start)start=Object.fromEntries(['angle','distance','eye','otherEye'].map(id=>[id,el(id).value]));
      el('otherEye').value=Math.min(input.eye,second);
      el('eye').value=r.eye;
      el('distance').value=far;
      el('angle').value=r.angle;
      render();
    };
    const value=(r.cm/100).toFixed(2);
    el('walkNet').textContent=(r.open?'A ray gets through.':'All paths blocked.')+' Minimum for the range: '+value+' m.';
    button.hidden=false;
    button.disabled=input.screenHeight===r.cm/100;
    button.textContent='Set screen to '+value+' m';
    button.onclick=()=>{el('screenHeight').value=value;render()};
  }
  for(const id of ['otherEye','far'])el(id).addEventListener('input',showWalk);
  function render() {
    const input = currentInput();
    const result = evaluate(input);
    compareEyes(input,result);showWalk();
    for (const key of Object.keys(limits)) {
      const error = result.errors?.[key] || "";
      el(key+"-error").textContent = error;
      el(key).setAttribute("aria-invalid", String(Boolean(error)));
      if (key.startsWith("screen")) el(key).disabled = !input.screenEnabled;
    }
    if (Number.isFinite(input.angle) && !result.errors?.angle) el("angle-slider").value = input.angle;
    document.querySelectorAll("[data-case]").forEach(button => {
      const preset = presets[Number(button.dataset.case)];
      const same = Object.keys(preset).every(key => input[key] === preset[key]);
      button.setAttribute("aria-pressed",String(same));
    });
    el("outcome").dataset.state = result.status;
    const explanations = {
      reaches_eye: "The reflected path crosses the eye at the selected distance.",
      misses_glazing: "The required bounce lies outside the pane. Dashed lines show the construction only.",
      blocked_incoming: "The sunlight meets the screen before it reaches the pane.",
      blocked_outgoing: "The ray reaches the pane, then meets the screen before the eye."
    };
    el("verdict").textContent = titles[result.status] || "Check the geometry";
    el("explanation").textContent = explanations[result.status] || "Correct the marked inputs to trace the ray.";
    el("bounce").textContent = result.valid ? precision(result.reflectionHeight)+" m" : "—";
    el("band").textContent = result.valid ? (result.angleBand ? result.angleBand.map(n=>precision(n,intervalDigits(...result.angleBand))+"°").join(" – ") : "None from 0° to 85°") : "—";
    const screenBand = el("screen-band");
    screenBand.hidden = !(result.valid && input.screenEnabled);
    if (!screenBand.hidden) {
      const band = result.visibleBand;
      let interval = "No angle reaches the eye.";
      if (band) {
        const digits = intervalDigits(band.min, band.max);
        if (band.min === band.max) interval = precision(band.min,digits) + "° only.";
        else if (band.minInclusive) interval = precision(band.min,digits) + "° to " + precision(band.max,digits) + "°, both ends included.";
        else interval = "Above " + precision(band.min,digits) + "° through " + precision(band.max,digits) + "°.";
      }
      screenBand.textContent = "With screen (approx.): " + interval;
    } else screenBand.textContent = "";
    const readings = el("screen-readings");
    readings.hidden = !(result.valid && input.screenEnabled && result.paneHit);
    readings.textContent = readings.hidden ? "" :
      edgeGap(input, result) + " Approximate heights without obstruction: incoming " + precision(result.incomingHeight) + " m, reflected " + precision(result.outgoingHeight) + " m.";
    const span = result.visibleBand;
    el("edges").hidden = !span;
    if (span) {
      const single = span.min === span.max;
      el("edge-note").textContent = "Displayed limits are rounded. These buttons use the full calculated angles. " +
        (single ? "Only one angle reaches the eye." : span.minInclusive ?
          "Both endpoints reach the eye." : "The lower limit touches the screen and is blocked. The upper limit reaches the eye.");
      el("low").textContent = single ? "Only angle" : "Lower limit";
      for (const [id, value] of [["low",span.min], ["middle",(span.min+span.max)/2], ["high",span.max]]) {
        const btn = el(id);
        btn.hidden = single && id !== "low";
        btn.setAttribute("aria-pressed",String(input.angle === value));
        btn.onclick = () => { el("angle").value = String(value); render(); };
      }
      el("chosen").textContent = input.angle + "° · " + titles[result.status];
    } else el("chosen").textContent = "";
    graph(input,result);
  }
  function loadPreset(index) {
    start=null;
    el('far').value='12';
    el('otherEye').value='1.8';
    const preset = presets[index];
    for (const key of Object.keys(limits)) el(key).value = preset[key];
    el("screenEnabled").checked = preset.screenEnabled;
    render();
  }
  document.querySelector("form").addEventListener("submit",e=>e.preventDefault());
  document.querySelector("form").addEventListener("input",event=>{
    if (event.target.id === "angle-slider") el("angle").value = event.target.value;
    render();
  });
  document.querySelectorAll("[data-case]").forEach(button=>button.addEventListener("click",()=>loadPreset(Number(button.dataset.case))));
  new ResizeObserver(()=>graph(currentInput(),evaluate(currentInput()))).observe(el("diagram"));
  loadPreset(0);
})();
