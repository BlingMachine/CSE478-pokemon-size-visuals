const margin = { top: 24, right: 28, bottom: 56, left: 68 };
const width = 1040 - margin.left - margin.right;
const height = 560 - margin.top - margin.bottom;

const defaultColor = "#475569";
const typePalette = {
  Normal: "#A8A77A",
  Fire: "#EE8130",
  Water: "#6390F0",
  Electric: "#F7D02C",
  Grass: "#7AC74C",
  Ice: "#96D9D6",
  Fighting: "#C22E28",
  Poison: "#A33EA1",
  Ground: "#E2BF65",
  Flying: "#A98FF3",
  Psychic: "#F95587",
  Bug: "#A6B91A",
  Rock: "#B6A136",
  Ghost: "#735797",
  Dragon: "#6F35FC",
  Dark: "#705746",
  Steel: "#B7B7CE",
  Fairy: "#D685AD"
};

let highlightByType = false;
const highlightedTypes = new Set();

// Story focus, driven by the scroll steps on the main page (index.html).
// focusNames: Pokémon to highlight and label. focusHeightBelow: keep everything
// shorter than this height visible and fade the rest.
let focusActive = false;
let focusNames = new Set();
let focusHeightBelow = null;

// The page can ask for a focus before the CSV has loaded; remember it until then.
let pendingFocus = null;
window.scatter = {
  focus(items, opts) { pendingFocus = [items, opts]; },
  reset() { pendingFocus = null; }
};

const errorBanner = document.getElementById("error-banner");

function showError(message) {
  errorBanner.textContent = message;
  errorBanner.style.display = "block";
}

const svg = d3
  .select("#chart")
  .append("svg")
  .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
  .append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

const xGridGroup = svg.append("g").attr("class", "grid");
const yGridGroup = svg.append("g").attr("class", "grid");
const xAxisGroup = svg.append("g").attr("transform", `translate(0,${height})`);
const yAxisGroup = svg.append("g");
const pointsGroup = svg.append("g").attr("class", "points");
const annotationGroup = svg.append("g").attr("class", "annotations").attr("pointer-events", "none");

svg
  .append("text")
  .attr("class", "axis-label")
  .attr("x", width / 2)
  .attr("y", height + 42)
  .attr("text-anchor", "middle")
  .text("Weight (kg)");

svg
  .append("text")
  .attr("class", "axis-label")
  .attr("transform", "rotate(-90)")
  .attr("x", -height / 2)
  .attr("y", -48)
  .attr("text-anchor", "middle")
  .text("Height (m)");

const tooltip = d3.select("#tooltip");
const typeControlsEl = d3.select("#type-controls");
const typeTogglesGridEl = d3.select("#type-toggles-grid");
const toggleEl = document.getElementById("typeToggle");
const selectAllBtn = document.getElementById("selectAllTypesBtn");
const clearAllBtn = document.getElementById("clearAllTypesBtn");

function getTypeColor(type) {
  return typePalette[type] || "#3b82f6";
}

function isTypeHighlighted(type) {
  if (!highlightByType) return false;
  if (highlightedTypes.size === 0) return true;
  return highlightedTypes.has(type);
}

function isFocused(d) {
  return focusActive && focusNames.has(d.name);
}

function getBaseRadius(d) {
  if (focusActive) {
    if (isFocused(d)) return 7;
    if (focusHeightBelow !== null && d.heightM < focusHeightBelow) return 4.5;
    return 3.5;
  }
  if (highlightByType && highlightedTypes.size > 0 && highlightedTypes.has(d.type_1)) {
    return 6;
  }
  return 4.5;
}

function getBaseOpacity(d) {
  if (focusActive) {
    if (isFocused(d)) return 1;
    if (focusHeightBelow !== null) return d.heightM < focusHeightBelow ? 0.72 : 0.12;
    return 0.12;
  }
  if (!highlightByType) return 0.72;
  if (highlightedTypes.size === 0) return 0.85;
  return highlightedTypes.has(d.type_1) ? 0.95 : 0.1;
}

function getFill(d) {
  if (isFocused(d)) return "#0f172a";
  return isTypeHighlighted(d.type_1) ? getTypeColor(d.type_1) : defaultColor;
}

// 0.1 -> "0.1", 1.6 -> "1.6", 999.9 -> "999.9"
function formatSize(v) {
  return d3.format(",~f")(v);
}


function drawHumanShadow(plotGroup, xScale, yScale, innerWidth, innerHeight) {
    const humanHeight = 1.7;

    // x position near the right side of the plot
    const x = xScale(850);

    // top of the human aligns with 1.7 m
    const topY = yScale(humanHeight);

    // feet sit on the bottom edge of the plot
    const bottomY = innerHeight;

    const heightPx = bottomY - topY;

    // keep proportions simple
    const bodyWidth = heightPx * 0.16;
    const headRadius = heightPx * 0.09;
    const torsoHeight = heightPx * 0.38;
    const legHeight = heightPx - (headRadius * 2 + torsoHeight);
    const armHeight = heightPx * 0.26;

    const silhouette = plotGroup.append("g")
        .attr("class", "human-shadow")
        .attr("transform", `translate(${x}, 0)`)
        .attr("opacity", 0.22)
        .attr("pointer-events", "none");

    // head
    silhouette.append("circle")
        .attr("cx", 0)
        .attr("cy", topY + headRadius)
        .attr("r", headRadius)
        .attr("fill", "#1f2a44");

    // torso
    silhouette.append("rect")
        .attr("x", -bodyWidth / 2)
        .attr("y", topY + headRadius * 2)
        .attr("width", bodyWidth)
        .attr("height", torsoHeight)
        .attr("rx", bodyWidth * 0.2)
        .attr("fill", "#1f2a44");

    // left leg
    silhouette.append("rect")
        .attr("x", -bodyWidth / 2)
        .attr("y", topY + headRadius * 2 + torsoHeight)
        .attr("width", bodyWidth * 0.38)
        .attr("height", legHeight)
        .attr("rx", 2)
        .attr("fill", "#1f2a44");

    // right leg
    silhouette.append("rect")
        .attr("x", bodyWidth * 0.12)
        .attr("y", topY + headRadius * 2 + torsoHeight)
        .attr("width", bodyWidth * 0.38)
        .attr("height", legHeight)
        .attr("rx", 2)
        .attr("fill", "#1f2a44");

    // left arm
    silhouette.append("rect")
        .attr("x", -bodyWidth * 0.9)
        .attr("y", topY + headRadius * 2 + bodyWidth * 0.1)
        .attr("width", bodyWidth * 0.3)
        .attr("height", armHeight)
        .attr("rx", 2)
        .attr("fill", "#1f2a44");

    // right arm
    silhouette.append("rect")
        .attr("x", bodyWidth * 0.6)
        .attr("y", topY + headRadius * 2 + bodyWidth * 0.1)
        .attr("width", bodyWidth * 0.3)
        .attr("height", armHeight)
        .attr("rx", 2)
        .attr("fill", "#1f2a44");
}


d3.csv("metadata_pokemon.csv", (d) => {
  const rawWeightHg = +d.weight;
  const rawHeightDm = +d.height;
  if (!Number.isFinite(rawWeightHg) || !Number.isFinite(rawHeightDm) || rawWeightHg <= 0 || rawHeightDm <= 0) {
    return null;
  }
  return {
    name: d.name,
    id: +d.id,
    heightM: rawHeightDm / 10,
    weightKg: rawWeightHg / 10,
    type_1: d.type_1 ? d.type_1.trim() : "Unknown",
    type_2: d.type_2 && d.type_2.trim() !== "" ? d.type_2.trim() : null
  };
})
  .then((data) => {
    if (!data || data.length === 0) {
      showError("No valid rows found in metadata_pokemon.csv.");
      return;
    }

    const xScale = d3
      .scaleLog()
      .domain([d3.min(data, (d) => d.weightKg), d3.max(data, (d) => d.weightKg)])
      .range([0, width])
      .nice();

    const yScale = d3
      .scaleLog()
      .domain([d3.min(data, (d) => d.heightM), d3.max(data, (d) => d.heightM)])
      .range([height, 0])
      .nice();

    xAxisGroup.call(d3.axisBottom(xScale).ticks(6, "~g"));
    yAxisGroup.call(d3.axisLeft(yScale).ticks(6, "~g"));

    xGridGroup
      .attr("transform", `translate(0,${height})`)
      .call(d3.axisBottom(xScale).ticks(6).tickSize(-height).tickFormat(""));

    yGridGroup.call(d3.axisLeft(yScale).ticks(6).tickSize(-width).tickFormat(""));

    const circles = pointsGroup
      .selectAll("circle")
      .data(data, (d) => `${d.id}-${d.name}`)
      .join("circle")
      .attr("cx", (d) => xScale(d.weightKg))
      .attr("cy", (d) => yScale(d.heightM))
      .attr("r", (d) => getBaseRadius(d))
      .attr("fill", defaultColor)
      .attr("fill-opacity", (d) => getBaseOpacity(d))
      .attr("stroke", "#ffffff")
      .attr("stroke-width", 0.7)
      .on("mouseenter", function (event, d) {
        d3.select(this)
          .raise()
          .interrupt()
          .attr("r", 7.5)
          .attr("fill-opacity", 1)
          .attr("stroke", "#0f172a")
          .attr("stroke-width", 1.5);

        const typesLabel = d.type_2 ? `${d.type_1} / ${d.type_2}` : d.type_1;
        tooltip
          .style("opacity", 1)
          .html(
            `<strong>#${d.id} ${d.name}</strong>` +
              `Type: ${typesLabel}<br/>` +
              `Height: ${d.heightM.toFixed(1)} m<br/>` +
              `Weight: ${d.weightKg.toFixed(1)} kg`
          );
      })
      .on("mousemove", function (event) {
        tooltip
          .style("left", `${event.clientX + 14}px`)
          .style("top", `${event.clientY - 12}px`);
      })
      .on("mouseleave", function (event, d) {
        d3.select(this)
          .interrupt()
          .attr("r", getBaseRadius(d))
          .attr("fill-opacity", getBaseOpacity(d))
          .attr("stroke", "#ffffff")
          .attr("stroke-width", 0.7);
        tooltip.style("opacity", 0);
      });

    const uniqueTypes = Array.from(new Set(data.map((d) => d.type_1))).sort();

    const cards = typeTogglesGridEl
      .selectAll("label")
      .data(uniqueTypes)
      .join("label")
      .attr("class", "type-toggle-card active");

    const typeLabelSpan = cards.append("span").attr("class", "type-label");

    typeLabelSpan
      .append("span")
      .attr("class", "type-swatch")
      .style("background-color", (d) => getTypeColor(d));

    typeLabelSpan.append("span").text((d) => d);

    const switchWrapper = cards.append("span").attr("class", "switch small");

    const typeInputs = switchWrapper
      .append("input")
      .attr("type", "checkbox")
      .attr("aria-label", (d) => `Highlight ${d} type`)
      .on("change", function (event, type) {
        if (event.target.checked) {
          highlightedTypes.add(type);
        } else {
          highlightedTypes.delete(type);
        }
        syncTypeToggleUI();
        updatePointStyles();
      });

    switchWrapper.append("span").attr("class", "slider");

    function syncTypeToggleUI() {
      typeInputs.property("checked", (d) => highlightedTypes.has(d));
      cards
        .classed("active", (d) => highlightedTypes.size === 0 || highlightedTypes.has(d))
        .classed("inactive", (d) => highlightedTypes.size > 0 && !highlightedTypes.has(d));
    }

    function updatePointStyles(duration = 200) {
      circles
        .interrupt()
        .transition()
        .duration(duration)
        .attr("fill", (d) => getFill(d))
        .attr("fill-opacity", (d) => getBaseOpacity(d))
        .attr("r", (d) => getBaseRadius(d));
      // Focused points on top so they're never hidden behind faded ones
      circles.filter((d) => isFocused(d)).raise();
    }

    // ---------- Story focus ----------
    // items: names, or { name, dx, dy, anchor } to place a label by hand.
    // opts.humanLine: draw a dashed line at 1.7 m. opts.heightBelow: fade Pokémon at or above this height.
    function applyFocus(items = [], opts = {}) {
      const list = items.map((it) => (typeof it === "string" ? { name: it } : it));
      focusNames = new Set(list.map((it) => it.name));
      focusHeightBelow = opts.heightBelow ?? null;
      focusActive = list.length > 0 || focusHeightBelow !== null;
      updatePointStyles(450);
      drawAnnotations(list, opts);
    }

    function drawAnnotations(list, opts) {
      annotationGroup.selectAll("*").interrupt().remove();

      if (opts.humanLine) {
        const y = yScale(1.7);
        const g = annotationGroup.append("g").style("opacity", 0);
        g.append("line")
          .attr("x1", 0)
          .attr("x2", width)
          .attr("y1", y)
          .attr("y2", y)
          .attr("stroke", "#0f172a")
          .attr("stroke-width", 1.5)
          .attr("stroke-dasharray", "6,4");
        g.append("text")
          .attr("class", "annotation-label")
          .attr("x", width - 4)
          .attr("y", y - 8)
          .attr("text-anchor", "end")
          .text("Adult human, 1.7 m");


        drawHumanShadow(g, xScale, yScale, width, height);

        g.transition().duration(450).style("opacity", 1);
      }


      // Image callouts use the artwork already stored in comparison/images.
      const bubbleWidth = 108;
      const bubbleHeight = 116;
      const bubblePadding = 8;
      const occupied = [];
      const selected = list.map(item => ({
        item,
        pokemon: data.find(p => p.name === item.name)
      })).filter(entry => entry.pokemon);

      function intersects(a, b, gap = 8) {
        return a.x < b.x + b.w + gap &&
               a.x + a.w + gap > b.x &&
               a.y < b.y + b.h + gap &&
               a.y + a.h + gap > b.y;
      }

      // Keep callouts inside the plot and separate from other highlighted points.
      function placeBubble(cx, cy) {
        const candidates = [];
        for (const distance of [24, 55, 90, 135, 185, 245]) {
          for (const [dx, dy] of [
            [1,-1],[-1,-1],[1,1],[-1,1],[0,-1],[0,1],[1,0],[-1,0]
          ]) {
            candidates.push({
              x: Math.max(bubblePadding, Math.min(width - bubbleWidth - bubblePadding,
                  cx + dx * distance - bubbleWidth / 2)),
              y: Math.max(bubblePadding, Math.min(height - bubbleHeight - bubblePadding,
                  cy + dy * distance - bubbleHeight / 2))
            });
          }
        }

        // Fallback positions for clustered highlights such as Haunter and Gastly.
        for (let y = bubblePadding; y <= height - bubbleHeight - bubblePadding; y += 24) {
          for (let x = bubblePadding; x <= width - bubbleWidth - bubblePadding; x += 24) {
            candidates.push({ x, y });
          }
        }

        let best = null;
        let lowest = Infinity;

        for (const c of candidates) {
          const box = { ...c, w: bubbleWidth, h: bubbleHeight };
          if (occupied.some(other => intersects(box, other))) continue;

          // Never cover the dots being called out, even if they are close together.
          if (selected.some(({pokemon}) => {
            const x = xScale(pokemon.weightKg);
            const y = yScale(pokemon.heightM);
            return x > box.x - 13 && x < box.x + box.w + 13 &&
                   y > box.y - 13 && y < box.y + box.h + 13;
          })) continue;

          // On the human-height step, avoid covering the dashed line and its label.
          const humanY = yScale(1.7);
          const crossesHumanLine = opts.humanLine &&
            box.y < humanY + 8 && box.y + box.h > humanY - 8;

          const nearX = Math.max(box.x, Math.min(cx, box.x + box.w));
          const nearY = Math.max(box.y, Math.min(cy, box.y + box.h));
          const distance = Math.hypot(nearX - cx, nearY - cy);
          const score = distance + (crossesHumanLine ? 350 : 0);

          if (score < lowest) {
            lowest = score;
            best = box;
          }
        }
        return best;
      }

      selected.forEach(({ pokemon: d }) => {
        const cx = xScale(d.weightKg);
        const cy = yScale(d.heightM);
        const box = placeBubble(cx, cy);
        if (!box) return; // no collision-free space; leave its highlighted dot visible
        occupied.push(box);

        const g = annotationGroup.append("g")
          .attr("class", "pokemon-callout")
          .style("opacity", 0);

        // Point the bubble toward its associated dot.
        const anchorX = Math.max(box.x + 9, Math.min(cx, box.x + box.w - 9));
        const anchorY = cy < box.y ? box.y :
                        cy > box.y + box.h ? box.y + box.h :
                        cx < box.x ? Math.max(box.y + 9, Math.min(cy, box.y + box.h - 9)) :
                                     Math.max(box.y + 9, Math.min(cy, box.y + box.h - 9));
        const tailX = cx < box.x ? box.x : cx > box.x + box.w ? box.x + box.w : anchorX;
        const tailY = cy < box.y ? box.y : cy > box.y + box.h ? box.y + box.h : anchorY;
        const tx = (cx < box.x || cx > box.x + box.w) ? tailX : anchorX;
        const ty = (cy < box.y || cy > box.y + box.h) ? tailY : anchorY;
        const side = (cx < box.x || cx > box.x + box.w) ? "vertical" : "horizontal";
        const half = 7;
        const base1 = side === "vertical" ? [tx, ty - half] : [tx - half, ty];
        const base2 = side === "vertical" ? [tx, ty + half] : [tx + half, ty];

        g.append("path")
          .attr("d", `M${base1[0]},${base1[1]} L${cx},${cy} L${base2[0]},${base2[1]} Z`)
          .attr("fill", "#fffbf5")
          .attr("stroke", "#b84c16")
          .attr("stroke-width", 1.5)
          .attr("stroke-linejoin", "round");

        g.append("rect")
          .attr("x", box.x).attr("y", box.y)
          .attr("width", box.w).attr("height", box.h)
          .attr("rx", 12)
          .attr("fill", "#fffbf5")
          .attr("stroke", "#b84c16")
          .attr("stroke-width", 1.5);

        g.append("image")
          .attr("href", `../comparison/images/${d.id}.png`)
          .attr("x", box.x + 12)
          .attr("y", box.y + 5)
          .attr("width", box.w - 24)
          .attr("height", 76)
          .attr("preserveAspectRatio", "xMidYMid meet");

        g.append("text")
          .attr("x", box.x + box.w / 2)
          .attr("y", box.y + 93)
          .attr("text-anchor", "middle")
          .attr("font-size", 13)
          .attr("font-weight", 700)
          .attr("fill", "#16130f")
          .text(d.name);

        g.append("text")
          .attr("x", box.x + box.w / 2)
          .attr("y", box.y + 108)
          .attr("text-anchor", "middle")
          .attr("font-size", 11)
          .attr("fill", "#74685b")
          .text(`${formatSize(d.heightM)} m, ${formatSize(d.weightKg)} kg`);

        g.transition().delay(100).duration(400).style("opacity", 1);
      });

    }

    window.scatter = {
      focus: applyFocus,
      reset: () => applyFocus([], {})
    };
    if (pendingFocus) applyFocus(...pendingFocus);

    selectAllBtn.addEventListener("click", () => {
      highlightedTypes.clear();
      uniqueTypes.forEach((t) => highlightedTypes.add(t));
      syncTypeToggleUI();
      updatePointStyles();
    });

    clearAllBtn.addEventListener("click", () => {
      highlightedTypes.clear();
      syncTypeToggleUI();
      updatePointStyles();
    });

    toggleEl.addEventListener("change", (e) => {
      highlightByType = e.target.checked;
      if (!highlightByType) {
        highlightedTypes.clear();
      }
      typeControlsEl.classed("visible", highlightByType);
      syncTypeToggleUI();
      updatePointStyles();
    });
  })
  .catch((err) => {
    console.error("Failed to load metadata_pokemon.csv:", err);
    showError(
      'Could not load "metadata_pokemon.csv". Make sure you open scatterplot.html through a local web server (e.g., "python3 -m http.server") rather than opening scatterplot.html directly as a file.'
    );
  });