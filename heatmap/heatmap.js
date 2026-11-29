// Heatmap: median Pokémon size for every primary type (rows) and generation (columns).
//
// Everything is wrapped in a function so names like `svg` and `margin`
// don't clash with the other charts when they're combined into one page.
(function () {

  // ---------- 1. Settings ----------
  const margin = { top: 34, right: 16, bottom: 78, left: 104 };
  const width = 960 - margin.left - margin.right;
  const rowHeight = 26;

  const SMALL_GROUP = 3; // cells with fewer Pokémon than this are striped and left out of the color range

  // Same 18 type colors as the scatterplot, bar chart and line chart
  const typeColors = {
    Normal: "#A8A77A", Fire: "#EE8130", Water: "#6390F0", Electric: "#F7D02C",
    Grass: "#7AC74C", Ice: "#96D9D6", Fighting: "#C22E28", Poison: "#A33EA1",
    Ground: "#E2BF65", Flying: "#A98FF3", Psychic: "#F95587", Bug: "#A6B91A",
    Rock: "#B6A136", Ghost: "#735797", Dragon: "#6F35FC", Dark: "#705746",
    Steel: "#B7B7CE", Fairy: "#D685AD"
  };
  const types = Object.keys(typeColors);
  const gens = d3.range(1, 10);

  // Last Pokédex number in each generation (Gen 9 ends at #1025, but our data stops at #998)
  const genEnds = [151, 251, 386, 493, 649, 721, 809, 905, 1025];

  const measures = {
    weight: { label: "Median weight", short: "weight", unit: "kg", value: d => d.weight, big: "Heaviest", small: "Lightest" },
    height: { label: "Median height", short: "height", unit: "m", value: d => d.height, big: "Tallest", small: "Shortest" },
    density: { label: "Median density", short: "density", unit: "kg/m³", value: d => d.density, big: "Densest", small: "Least dense" }
  };
  let measure = "weight";

  // One orange ramp, light (small) to dark (big). A single hue, so darker always means bigger.
  const ramp = ["#f9dfc6", "#f5c497", "#efa468", "#e2803c", "#c85b1f", "#983e12", "#5a240a"];
  const color = d3.scaleSequentialLog(d3.interpolateRgbBasis(ramp)).clamp(true);

  // 0.65 -> "0.65", 1.55 -> "1.55", 31.2 -> "31.2", 950 -> "950", 12000 -> "12,000"
  function num(v) {
    if (v >= 100) return d3.format(",.0f")(v);
    if (v >= 10) return d3.format(".1~f")(v);
    return d3.format(".3~r")(v);
  }

  const tooltip = d3.select("#heat-tooltip");

  // ---------- 2. Load the data ----------
  d3.csv("../scatterplot/metadata_pokemon.csv").then(raw => {
    const pokemon = raw
      .map(d => {
        const id = +d.id;
        const height = +d.height / 10; // decimeters -> meters
        const weight = +d.weight / 10; // hectograms -> kilograms
        return {
          name: d.name,
          id,
          type: d.type_1 ? d.type_1.trim() : "",
          gen: genEnds.findIndex(end => id <= end) + 1,
          height,
          weight,
          density: weight / height ** 3
        };
      })
      .filter(d => d.type && d.height > 0 && d.weight > 0);

    const byCell = d3.group(pokemon, d => d.type, d => d.gen);
    const byType = d3.group(pokemon, d => d.type);

    // ---------- 3. Build the empty chart ----------
    const height = types.length * rowHeight;

    const svgRoot = d3.select("#heat-chart")
      .append("svg")
      .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
      .attr("role", "img")
      .attr("aria-label", "Heatmap of median Pokémon size by primary type and generation");

    // Diagonal stripes for cells with very few Pokémon
    svgRoot.append("defs")
      .append("pattern")
      .attr("id", "heat-stripes")
      .attr("width", 6)
      .attr("height", 6)
      .attr("patternUnits", "userSpaceOnUse")
      .attr("patternTransform", "rotate(45)")
      .append("rect")
      .attr("width", 2.5)
      .attr("height", 6)
      .attr("fill", "rgba(255, 255, 255, 0.75)");

    const svg = svgRoot.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    const x = d3.scaleBand().domain(gens).range([0, width]);
    const y = d3.scaleBand().range([0, height]);

    const colLabels = svg.append("g")
      .selectAll("text")
      .data(gens)
      .join("text")
      .attr("class", "heat-col-label")
      .attr("x", g => x(g) + x.bandwidth() / 2)
      .attr("y", -12)
      .attr("text-anchor", "middle")
      .text(g => (g === 9 ? "Gen 9*" : `Gen ${g}`));

    const rowLayer = svg.append("g");
    const cellLayer = svg.append("g");
    const legendLayer = svg.append("g").attr("transform", `translate(0,${height + 30})`);

    // One entry per (type, generation), including empty ones
    const cells = types.flatMap(type => gens.map(gen => {
      const members = byCell.get(type)?.get(gen) || [];
      return { type, gen, members };
    }));

    // ---------- 4. Draw / redraw ----------
    function update() {
      const m = measures[measure];

      cells.forEach(c => {
        c.median = c.members.length ? d3.median(c.members, m.value) : null;
        c.big = c.members.length ? d3.greatest(c.members, m.value) : null;
        c.small = c.members.length ? d3.least(c.members, m.value) : null;
      });

      // Biggest type on top
      const typeMedians = new Map(types.map(t => [t, d3.median(byType.get(t), m.value)]));
      const order = types.slice().sort((a, b) => d3.descending(typeMedians.get(a), typeMedians.get(b)));
      y.domain(order);

      // The color range comes from cells with 3+ Pokémon (5th to 95th percentile),
      // so one extreme cell can't wash out the rest of the colors. Cells outside
      // the range get the lightest or darkest color.
      const reliable = cells.filter(c => c.members.length >= SMALL_GROUP).map(c => c.median).sort(d3.ascending);
      color.domain([d3.quantileSorted(reliable, 0.05), d3.quantileSorted(reliable, 0.95)]);

      const t = svg.transition().duration(600);

      // Row labels: type swatch + name
      const rows = rowLayer.selectAll("g.heat-row")
        .data(order, d => d)
        .join(enter => {
          const g = enter.append("g").attr("class", "heat-row")
            .attr("transform", d => `translate(0,${y(d) + y.bandwidth() / 2})`);
          g.append("circle").attr("cx", -92).attr("r", 5.5).attr("fill", d => typeColors[d]);
          g.append("text").attr("class", "heat-row-label").attr("x", -82).attr("dy", "0.35em").text(d => d);
          return g;
        });
      rows.transition(t).attr("transform", d => `translate(0,${y(d) + y.bandwidth() / 2})`);

      // Cells: 2px white gap between neighbours, rounded corners
      const groups = cellLayer.selectAll("g.heat-cell-group")
        .data(cells, d => `${d.type}-${d.gen}`)
        .join(enter => {
          const g = enter.append("g").attr("class", "heat-cell-group")
            .attr("transform", d => `translate(${x(d.gen) + 1},${y(d.type) + 1})`);
          g.append("rect").attr("class", "heat-cell")
            .attr("width", x.bandwidth() - 2)
            .attr("height", y.bandwidth() - 2)
            .attr("rx", 4);
          g.append("rect").attr("class", "heat-stripes")
            .attr("width", x.bandwidth() - 2)
            .attr("height", y.bandwidth() - 2)
            .attr("rx", 4)
            .attr("fill", "url(#heat-stripes)")
            .attr("pointer-events", "none");
          return g;
        });

      groups.transition(t).attr("transform", d => `translate(${x(d.gen) + 1},${y(d.type) + 1})`);

      groups.select("rect.heat-cell")
        .attr("stroke", d => (d.members.length ? "none" : "#d9cab4"))
        .attr("stroke-dasharray", d => (d.members.length ? null : "3,3"))
        .transition(t)
        .attr("fill", d => (d.members.length ? color(d.median) : "#fbf5ec"));

      groups.select("rect.heat-stripes")
        .attr("display", d => (d.members.length > 0 && d.members.length < SMALL_GROUP ? null : "none"));

      groups
        .on("mousemove", (event, d) => showTooltip(event, d))
        .on("mouseenter", function (event, d) {
          d3.select(this).select("rect.heat-cell")
            .attr("stroke", "#16130f").attr("stroke-width", 2).attr("stroke-dasharray", null);
          rows.selectAll("text").classed("hovered", type => type === d.type);
          colLabels.classed("hovered", g => g === d.gen);
          showTooltip(event, d);
        })
        .on("mouseleave", function (event, d) {
          d3.select(this).select("rect.heat-cell")
            .attr("stroke", d.members.length ? "none" : "#d9cab4")
            .attr("stroke-width", 1)
            .attr("stroke-dasharray", d.members.length ? null : "3,3");
          rows.selectAll("text").classed("hovered", false);
          colLabels.classed("hovered", false);
          tooltip.style("opacity", 0);
        });

      drawLegend(m);
      writeTakeaway(m, typeMedians, order);
      drawTable(m, order);
    }

    // ---------- 5. Legend ----------
    function drawLegend(m) {
      legendLayer.selectAll("*").remove();
      const barWidth = 300;
      const [lo, hi] = color.domain();

      const gradientId = "heat-gradient";
      let gradient = svgRoot.select(`#${gradientId}`);
      if (gradient.empty()) {
        gradient = svgRoot.select("defs").append("linearGradient").attr("id", gradientId);
      }
      const legendScale = d3.scaleLog().domain([lo, hi]).range([0, barWidth]);
      gradient.selectAll("stop")
        .data(d3.range(0, 1.0001, 0.1))
        .join("stop")
        .attr("offset", p => `${p * 100}%`)
        .attr("stop-color", p => color(legendScale.invert(p * barWidth)));

      legendLayer.append("text")
        .attr("class", "heat-legend-title")
        .attr("y", -8)
        .text(`${m.label} (${m.unit}, log scale)`);

      legendLayer.append("rect")
        .attr("width", barWidth)
        .attr("height", 12)
        .attr("rx", 3)
        .attr("fill", `url(#${gradientId})`);

      // Ticks at 1-2-5 steps, plus both ends of the range ("≤" / "≥" because the ends are clamped)
      const steps = d3.range(-3, 7).flatMap(p => [1, 2, 5].map(s => +(s * 10 ** p).toPrecision(2)));
      let inner = steps.filter(v => legendScale(v) > 34 && legendScale(v) < barWidth - 34);
      if (inner.length > 4) inner = inner.filter(v => /^1/.test(String(v)) || v === inner[Math.floor(inner.length / 2)]);
      const ticks = [lo, ...inner, hi];
      legendLayer.selectAll("text.heat-legend-text")
        .data(ticks)
        .join("text")
        .attr("class", "heat-legend-text")
        .attr("x", v => legendScale(v))
        .attr("y", 26)
        .attr("text-anchor", (v, i) => (i === 0 ? "start" : i === ticks.length - 1 ? "end" : "middle"))
        .text((v, i) => (i === 0 ? `≤ ${num(v)}` : i === ticks.length - 1 ? `≥ ${num(v)}` : num(v)));

      // Swatches for striped and empty cells
      const keys = legendLayer.append("g").attr("transform", `translate(${barWidth + 48},0)`);
      const striped = keys.append("g");
      striped.append("rect").attr("width", 22).attr("height", 12).attr("rx", 3).attr("fill", color(Math.sqrt(lo * hi)));
      striped.append("rect").attr("width", 22).attr("height", 12).attr("rx", 3).attr("fill", "url(#heat-stripes)");
      striped.append("text").attr("class", "heat-legend-text").attr("x", 30).attr("y", 10).text("Fewer than 3 Pokémon");

      const empty = keys.append("g").attr("transform", "translate(180,0)");
      empty.append("rect").attr("width", 22).attr("height", 12).attr("rx", 3)
        .attr("fill", "#fbf5ec").attr("stroke", "#d9cab4").attr("stroke-dasharray", "3,3");
      empty.append("text").attr("class", "heat-legend-text").attr("x", 30).attr("y", 10).text("No Pokémon");
    }

    // ---------- 6. Takeaway sentence (computed, so it's right for every measure) ----------
    // Share of the spread in log size that type (or generation) accounts for.
    function shareExplained(groupKey, m) {
      const logs = pokemon.map(p => Math.log10(m.value(p)));
      const mean = d3.mean(logs);
      const total = d3.sum(logs, v => (v - mean) ** 2);
      const groups = d3.rollup(pokemon.map((p, i) => ({ key: p[groupKey], v: logs[i] })), v => v, d => d.key);
      let between = 0;
      groups.forEach(members => {
        const gm = d3.mean(members, d => d.v);
        between += members.length * (gm - mean) ** 2;
      });
      return between / total;
    }

    function writeTakeaway(m, typeMedians, order) {
      const top = order[0];
      const bottom = order[order.length - 1];
      const typeShare = shareExplained("type", m);
      const genShare = shareExplained("gen", m);
      const pct = v => (v < 0.01 ? "under 1%" : `about ${Math.round(v * 100)}%`);

      // Only claim what the numbers support
      const ratio = typeShare / Math.max(genShare, 1e-9);
      const headline = ratio >= 4
        ? "Type matters far more than generation."
        : ratio >= 1.5
          ? "Type matters more than generation, but neither explains much."
          : "Type and generation matter about equally here.";

      const words = {
        weight: ["heaviest", "lightest"],
        height: ["tallest", "shortest"],
        density: ["densest", "least dense"]
      }[measure];

      d3.select("#heat-takeaway").html(
        `<strong>${headline}</strong> ` +
        `A Pokémon's type accounts for ${pct(typeShare)} of the spread in ${m.short} (on a log scale), its generation for ${pct(genShare)}. ` +
        `${top} is the ${words[0]} type (median ${num(typeMedians.get(top))} ${m.unit}) and ${bottom} the ${words[1]} ` +
        `(${num(typeMedians.get(bottom))} ${m.unit}).`
      );
    }

    // ---------- 7. Table view (same numbers, for screen readers and exact values) ----------
    function drawTable(m, order) {
      const wrap = d3.select("#heat-table");
      wrap.selectAll("*").remove();
      const table = wrap.append("table");
      const head = table.append("thead").append("tr");
      head.append("th").text(`${m.label} (${m.unit})`);
      gens.forEach(g => head.append("th").text(g === 9 ? "Gen 9*" : `Gen ${g}`));

      const body = table.append("tbody");
      order.forEach(type => {
        const tr = body.append("tr");
        tr.append("td").text(type);
        gens.forEach(gen => {
          const c = cells.find(c => c.type === type && c.gen === gen);
          tr.append("td")
            .classed("small", c.members.length > 0 && c.members.length < SMALL_GROUP)
            .text(c.members.length ? `${num(c.median)} (${c.members.length})` : "–");
        });
      });
      wrap.append("p").attr("class", "heat-note")
        .text("Numbers in brackets are how many Pokémon are in each cell. Italic cells have fewer than 3.");
    }

    // ---------- 8. Hover ----------
    function showTooltip(event, d) {
      const m = measures[measure];
      const genLabel = d.gen === 9 ? "Gen 9*" : `Gen ${d.gen}`;
      let html = `<strong>${d.type} · ${genLabel}</strong><br>`;

      if (!d.members.length) {
        html += `<span class="muted">No ${d.type}-type Pokémon were introduced in this generation.</span>`;
      } else {
        html += `${m.label}: <strong>${num(d.median)} ${m.unit}</strong><br>`;
        html += `${d.members.length} Pokémon<br>`;
        if (d.members.length > 1) {
          html += `${m.big}: ${d.big.name} (${num(m.value(d.big))} ${m.unit})<br>`;
          html += `${m.small}: ${d.small.name} (${num(m.value(d.small))} ${m.unit})`;
        } else {
          html += `Only one: ${d.big.name}`;
        }
        if (d.members.length < SMALL_GROUP) {
          html += `<br><span class="muted">Fewer than 3 Pokémon, so this median is shaky.</span>`;
        }
      }
      if (d.gen === 9) html += `<br><span class="muted">Gen 9 is partial (data ends at #998).</span>`;

      tooltip.html(html).style("opacity", 1);

      // Keep the tooltip inside the window
      const box = tooltip.node().getBoundingClientRect();
      const left = event.clientX + 14 + box.width > window.innerWidth ? event.clientX - box.width - 14 : event.clientX + 14;
      const top = event.clientY + 14 + box.height > window.innerHeight ? event.clientY - box.height - 14 : event.clientY + 14;
      tooltip.style("left", `${left}px`).style("top", `${top}px`);
    }

    d3.select("#heat-measure").on("change", function () {
      measure = this.value;
      update();
    });

    update();

    // Let other parts of the page drive this chart, e.g. heatmap.setMeasure("height")
    window.heatmap = {
      setMeasure(name) {
        measure = name;
        d3.select("#heat-measure").property("value", name);
        update();
      }
    };
  });

})();
