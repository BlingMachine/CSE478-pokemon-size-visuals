// Line chart: median Pokémon size by generation, for all Pokémon and for chosen types.
//
// Everything is wrapped in a function so names like `svg` and `margin`
// don't clash with the other charts when they're combined into one page.
(function () {

  // ---------- 1. Settings ----------
  const margin = { top: 20, right: 130, bottom: 52, left: 64 };
  const width = 960 - margin.left - margin.right;
  const height = 420 - margin.top - margin.bottom;

  const ALL = "All Pokémon";
  const ALL_COLOR = "#0f172a";
  const MAX_TYPES = 5; // more lines than this turns into spaghetti

  // Same 18 type colors as the scatterplot
  const typeColors = {
    Normal: "#A8A77A", Fire: "#EE8130", Water: "#6390F0", Electric: "#F7D02C",
    Grass: "#7AC74C", Ice: "#96D9D6", Fighting: "#C22E28", Poison: "#A33EA1",
    Ground: "#E2BF65", Flying: "#A98FF3", Psychic: "#F95587", Bug: "#A6B91A",
    Rock: "#B6A136", Ghost: "#735797", Dragon: "#6F35FC", Dark: "#705746",
    Steel: "#B7B7CE", Fairy: "#D685AD"
  };

  // Last Pokédex number in each generation (Gen 9 ends at #1025, but our data stops at #998)
  const genEnds = [151, 251, 386, 493, 649, 721, 809, 905, 1025];

  const measures = {
    height: { label: "Median height", unit: "m", value: d => d.height, extreme: "Tallest" },
    weight: { label: "Median weight", unit: "kg", value: d => d.weight, extreme: "Heaviest" },
    density: { label: "Median density", unit: "kg/m³", value: d => d.density, extreme: "Densest" }
  };

  let measure = "height";
  let shownTypes = []; // types the reader turned on

  // 0.65 -> "0.65", 1.6 -> "1.6", 31.2 -> "31.2", 950 -> "950"
  function num(v) {
    if (v >= 100) return d3.format(",.0f")(v);
    if (v >= 10) return d3.format(".1~f")(v);
    return d3.format(".2~r")(v);
  }

  // Tick values for a log axis. Try the finest set of steps first (0.7, 0.8, 0.9, 1, 1.2, ...)
  // and fall back to coarser ones (1, 2, 5, 10, ...) until there are 8 ticks or fewer.
  const stepSets = [
    [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8, 9],
    [1, 1.5, 2, 3, 5, 7],
    [1, 2, 5],
    [1]
  ];
  function logTicks([lo, hi]) {
    for (const steps of stepSets) {
      const ticks = [];
      for (let power = -2; power <= 4; power++) {
        steps.forEach(s => ticks.push(+(s * 10 ** power).toPrecision(3)));
      }
      const inRange = ticks.filter(v => v >= lo && v <= hi);
      if (inRange.length <= 8) return inRange;
    }
  }

  // ---------- 2. Build the empty chart ----------
  const svg = d3.select("#line-chart")
    .append("svg")
    .attr("viewBox", `0 0 ${width + margin.left + margin.right} ${height + margin.top + margin.bottom}`)
    .append("g")
    .attr("transform", `translate(${margin.left},${margin.top})`);

  const x = d3.scalePoint().domain(d3.range(1, 10)).range([0, width]).padding(0.3);
  const y = d3.scaleLog().range([height, 0]);

  const yGrid = svg.append("g").attr("class", "line-grid");

  svg.append("g")
    .attr("class", "line-axis")
    .attr("transform", `translate(0,${height})`)
    .call(d3.axisBottom(x).tickFormat(g => (g === 9 ? "9*" : g)).tickSizeOuter(0));

  svg.append("text")
    .attr("class", "line-axis-label")
    .attr("x", width / 2)
    .attr("y", height + 42)
    .attr("text-anchor", "middle")
    .text("Generation");

  const yLabel = svg.append("text")
    .attr("class", "line-axis-label")
    .attr("transform", "rotate(-90)")
    .attr("x", -height / 2)
    .attr("y", -48)
    .attr("text-anchor", "middle");

  const lineLayer = svg.append("g");
  const labelLayer = svg.append("g");
  const hitLayer = svg.append("g"); // invisible bigger circles on top, for easy hovering

  const tooltip = d3.select("#line-tooltip");

  // ---------- 3. Load the data ----------
  d3.csv("../scatterplot/metadata_pokemon.csv").then(raw => {
    const pokemon = raw.map(d => {
      const id = +d.id;
      const height = +d.height / 10; // decimeters -> meters
      const weight = +d.weight / 10; // hectograms -> kilograms
      return {
        name: d.name,
        id,
        type: d.type_1,
        gen: genEnds.findIndex(end => id <= end) + 1,
        height,
        weight,
        density: weight / height ** 3
      };
    });

    const types = Object.keys(typeColors).sort();

    // ---------- 4. Type buttons ----------
    const typeButtons = d3.select("#line-type-buttons")
      .selectAll("button")
      .data(types)
      .join("button")
      .attr("class", "line-type-btn")
      .on("click", (event, type) => toggleType(type));

    typeButtons.append("span")
      .attr("class", "line-swatch")
      .style("background", type => typeColors[type]);
    typeButtons.append("span").text(type => type);

    function toggleType(type) {
      if (shownTypes.includes(type)) {
        shownTypes = shownTypes.filter(t => t !== type);
      } else if (shownTypes.length < MAX_TYPES) {
        shownTypes.push(type);
      } else {
        d3.select("#line-types-note").text(`Showing ${MAX_TYPES} types at most. Turn one off first.`);
        return;
      }
      update();
    }

    d3.select("#line-clear").on("click", () => {
      shownTypes = [];
      update();
    });

    d3.select("#line-measure").on("change", function () {
      measure = this.value;
      update();
    });

    // ---------- 5. Median per generation for one group ----------
    function summarize(group) {
      const m = measures[measure];
      const members = group === ALL ? pokemon : pokemon.filter(p => p.type === group);
      const points = d3.range(1, 10).map(gen => {
        const inGen = members.filter(p => p.gen === gen);
        if (inGen.length === 0) return { group, gen, n: 0, median: null };
        return {
          group,
          gen,
          n: inGen.length,
          median: d3.median(inGen, m.value),
          top: d3.greatest(inGen, m.value)
        };
      });
      return {
        group,
        color: group === ALL ? ALL_COLOR : typeColors[group],
        points,
        shown: points.filter(p => p.median !== null)
      };
    }

    // ---------- 6. Draw / redraw ----------
    function update() {
      const m = measures[measure];
      const series = [ALL, ...shownTypes].map(summarize);
      const allPoints = series.flatMap(s => s.shown);

      d3.select("#line-types-note").text("");
      typeButtons
        .classed("active", type => shownTypes.includes(type))
        .style("border-color", type => (shownTypes.includes(type) ? typeColors[type] : null));

      // Fit the y-axis to the lines that are showing
      const [lo, hi] = d3.extent(allPoints, d => d.median);
      y.domain([lo / 1.15, hi * 1.15]);

      const t = svg.transition().duration(600);

      yGrid.transition(t).call(
        d3.axisLeft(y).tickValues(logTicks(y.domain())).tickFormat(num).tickSize(-width).tickPadding(8)
      );
      yLabel.text(`${m.label} (${m.unit}, log scale)`);

      const line = d3.line()
        .defined(d => d.median !== null) // leave a gap where a type has no Pokémon
        .x(d => x(d.gen))
        .y(d => y(d.median));

      // One group per series: a line plus its points
      const groups = lineLayer.selectAll("g.line-series")
        .data(series, s => s.group)
        .join(
          enter => {
            const g = enter.append("g").attr("class", "line-series").style("opacity", 0);
            g.append("path").attr("fill", "none").attr("d", s => line(s.points));
            return g;
          },
          update => update,
          exit => exit.transition(t).style("opacity", 0).remove()
        );

      groups.transition(t).style("opacity", 1);

      groups.select("path")
        .transition(t)
        .attr("d", s => line(s.points))
        .attr("stroke", s => s.color)
        .attr("stroke-width", s => (s.group === ALL ? 3 : 2));

      groups.each(function (s) {
        d3.select(this)
          .selectAll("circle")
          .data(s.shown, d => d.gen)
          .join(
            enter => enter.append("circle")
              .attr("cx", d => x(d.gen))
              .attr("cy", d => y(d.median))
              .attr("r", s.group === ALL ? 5 : 4)
          )
          .transition(t)
          .attr("cx", d => x(d.gen))
          .attr("cy", d => y(d.median))
          // Medians of fewer than 3 Pokémon are hollow
          .attr("fill", d => (d.n < 3 ? "#ffffff" : s.color))
          .attr("stroke", d => (d.n < 3 ? s.color : "#ffffff"))
          .attr("stroke-width", 2);
      });

      // Lines added later sit on top; keep "All Pokémon" on top of everything
      groups.filter(s => s.group === ALL).raise();

      drawEndLabels(series, t);
      // Reversed so "All Pokémon" points are on top when two points sit in the same spot
      drawHitTargets(allPoints.slice().reverse());
    }

    // ---------- 7. Labels at the end of each line ----------
    function drawEndLabels(series, t) {
      const labels = series.map(s => {
        const last = s.shown[s.shown.length - 1];
        return { group: s.group, color: s.color, y: y(last.median), x: x(last.gen) };
      });

      // Push labels apart so they don't overlap (at least 15 px between them)
      labels.sort((a, b) => a.y - b.y);
      for (let i = 1; i < labels.length; i++) {
        labels[i].y = Math.max(labels[i].y, labels[i - 1].y + 15);
      }

      const items = labelLayer.selectAll("g.line-end")
        .data(labels, d => d.group)
        .join(enter => {
          const g = enter.append("g").attr("class", "line-end").style("opacity", 0);
          g.append("circle").attr("r", 4);
          g.append("text").attr("class", "line-end-label").attr("x", 9).attr("dy", "0.35em");
          return g;
        });

      // Lines that end before Gen 9 still get their label in the right margin
      items.transition(t)
        .attr("transform", d => `translate(${width + 18},${d.y})`)
        .style("opacity", 1);
      items.select("circle").attr("fill", d => d.color);
      items.select("text").text(d => d.group);
    }

    // ---------- 8. Hover ----------
    function drawHitTargets(points) {
      hitLayer.selectAll("circle")
        .data(points, d => `${d.group}-${d.gen}`)
        .join("circle")
        .attr("cx", d => x(d.gen))
        .attr("cy", d => y(d.median))
        .attr("r", 12)
        .attr("fill", "transparent")
        .on("mousemove", (event, d) => showTooltip(event, d))
        .on("mouseleave", () => tooltip.style("opacity", 0));
    }

    function showTooltip(event, d) {
      const m = measures[measure];
      let html = `<strong>${d.group} · Gen ${d.gen}</strong><br>`;
      html += `${m.label}: <strong>${num(d.median)} ${m.unit}</strong><br>`;
      html += `${d.n} Pokémon<br>`;
      html += `${m.extreme}: ${d.top.name} (${num(m.value(d.top))} ${m.unit})`;
      if (d.n < 3) html += `<br><span class="muted">Fewer than 3 Pokémon, so this median is shaky.</span>`;
      if (d.gen === 9) html += `<br><span class="muted">Gen 9 is partial (data ends at #998).</span>`;

      tooltip
        .html(html)
        .style("left", `${event.clientX + 14}px`)
        .style("top", `${event.clientY + 14}px`)
        .style("opacity", 1);
    }

    update();

    // Let other charts drive this one, e.g. lineChart.showType("Ghost") when a type is picked elsewhere
    window.lineChart = {
      setMeasure(name) {
        measure = name;
        d3.select("#line-measure").property("value", name);
        update();
      },
      showType(type) {
        if (!shownTypes.includes(type)) toggleType(type);
      },
      clearTypes() {
        shownTypes = [];
        update();
      }
    };
  });

})();
