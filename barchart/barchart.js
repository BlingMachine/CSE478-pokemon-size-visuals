const margin = { top: 28, right: 24, bottom: 72, left: 68 };
const width = 1040 - margin.left - margin.right;
const height = 520 - margin.top - margin.bottom;

const statMeta = {
  // hp: { label: "HP", unit: "" },
  // attack: { label: "Attack", unit: "" },
  // defense: { label: "Defense", unit: "" },
  // special_attack: { label: "Special Attack", unit: "" },
  // special_defense: { label: "Special Defense", unit: "" },
  // speed: { label: "Speed", unit: "" },
  height_m: { label: "Height (m)", unit: "m" },
  weight_kg: { label: "Weight (kg)", unit: "kg" }
};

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

const errorBanner = document.getElementById("error-banner");
const statSelect = document.getElementById("statSelect");
const sortSelect = document.getElementById("sortSelect");
const titleEl = document.getElementById("chart-title");
const subtitleEl = document.getElementById("chart-subtitle");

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

const yGridGroup = svg.append("g").attr("class", "grid");
const barsGroup = svg.append("g").attr("class", "bars");
const labelsGroup = svg.append("g").attr("class", "bar-labels");
const xAxisGroup = svg.append("g").attr("transform", `translate(0,${height})`);
const yAxisGroup = svg.append("g");

svg
  .append("text")
  .attr("class", "axis-label")
  .attr("x", width / 2)
  .attr("y", height + 54)
  .attr("text-anchor", "middle")
  .text("Primary Type");

const yAxisTitle = svg
  .append("text")
  .attr("class", "axis-label")
  .attr("transform", "rotate(-90)")
  .attr("x", -height / 2)
  .attr("y", -50)
  .attr("text-anchor", "middle")
  .text("Median HP");

const tooltip = d3.select("#tooltip");

function getTypeColor(type) {
  return typePalette[type] || "#3b82f6";
}

function formatNumber(val) {
  if (!Number.isFinite(val)) return "0";
  return Number.isInteger(val) ? String(val) : d3.format(".2~f")(val);
}

function formatWithUnit(val, unit) {
  const formatted = formatNumber(val);
  return unit ? `${formatted} ${unit}` : formatted;
}

d3.csv("metadata_pokemon.csv", (d) => {
  const type1 = d.type_1 ? d.type_1.trim() : "";
  if (!type1) return null;

  const rawHeightDm = +d.height;
  const rawWeightHg = +d.weight;

  // Stats other than height/weight may be unnecessary
  return {
    type_1: type1,
    // hp: +d.hp,
    // attack: +d.attack,
    // defense: +d.defense,
    // special_attack: +d.special_attack,
    // special_defense: +d.special_defense,
    // speed: +d.speed,
    height_m: Number.isFinite(rawHeightDm) ? rawHeightDm / 10 : NaN,
    weight_kg: Number.isFinite(rawWeightHg) ? rawWeightHg / 10 : NaN
  };
})
  .then((rows) => {
    if (!rows || rows.length === 0) {
      showError("No valid rows found in metadata_pokemon.csv.");
      return;
    }

    const groupedByType = d3.group(rows, (d) => d.type_1);
    let activeStatKey = statSelect.value;
    let activeMeta = statMeta[activeStatKey] || { label: activeStatKey, unit: "" };

    function computeAggregates(statKey, sortMode) {
      const stats = Array.from(groupedByType, ([type, items]) => {
        const values = items
          .map((item) => item[statKey])
          .filter((v) => Number.isFinite(v));

        return {
          type,
          count: values.length,
          median: d3.median(values) ?? 0
        };
      });

      if (sortMode === "asc") {
        stats.sort((a, b) => d3.ascending(a.median, b.median) || d3.ascending(a.type, b.type));
      } else if (sortMode === "alpha") {
        stats.sort((a, b) => d3.ascending(a.type, b.type));
      } else {
        stats.sort((a, b) => d3.descending(a.median, b.median) || d3.ascending(a.type, b.type));
      }

      return stats;
    }

    function positionTooltip(event) {
      tooltip
        .style("left", `${event.clientX + 14}px`)
        .style("top", `${event.clientY - 12}px`);
    }

    function render(statKey, sortMode) {
      activeStatKey = statKey;
      activeMeta = statMeta[statKey] || { label: statKey, unit: "" };

      const aggregated = computeAggregates(statKey, sortMode);
      const overallMedian = d3.median(rows, (d) => (Number.isFinite(d[statKey]) ? d[statKey] : null));

      titleEl.textContent = `Median ${activeMeta.label} by Primary Type`;
      subtitleEl.textContent = `Overall dataset median ${activeMeta.label}: ${formatWithUnit(overallMedian ?? 0, activeMeta.unit)} across ${rows.length} Pokémon`;
      yAxisTitle.text(`Median ${activeMeta.label}`);

      const xScale = d3
        .scaleBand()
        .domain(aggregated.map((d) => d.type))
        .range([0, width])
        .padding(0.22);

      const maxMedian = d3.max(aggregated, (d) => d.median) || 100;
      const yScale = d3
        .scaleLinear()
        .domain([0, maxMedian * 1.12])
        .range([height, 0])
        .nice();

      xAxisGroup
        .transition()
        .duration(350)
        .call(d3.axisBottom(xScale))
        .selectAll("text")
        .style("text-anchor", "end")
        .attr("dx", "-0.5em")
        .attr("dy", "0.25em")
        .attr("transform", "rotate(-35)");

      yAxisGroup
        .transition()
        .duration(350)
        .call(d3.axisLeft(yScale).ticks(6, "~g"));

      yGridGroup
        .transition()
        .duration(350)
        .call(d3.axisLeft(yScale).ticks(6).tickSize(-width).tickFormat(""));

      const bars = barsGroup
        .selectAll("rect")
        .data(aggregated, (d) => d.type);

      bars.exit().remove();

      const barsEnter = bars
        .enter()
        .append("rect")
        .attr("x", (d) => xScale(d.type))
        .attr("y", height)
        .attr("width", xScale.bandwidth())
        .attr("height", 0)
        .attr("rx", 4)
        .attr("fill", (d) => getTypeColor(d.type));

      const mergedBars = barsEnter
        .merge(bars)
        .on("mouseenter", function (event, d) {
          d3.select(this).attr("opacity", 0.82);
          tooltip
            .style("opacity", 1)
            .html(
              `<strong>${d.type}</strong>` +
                `Median ${activeMeta.label}: ${formatWithUnit(d.median, activeMeta.unit)}<br/>` +
                `Pokémon count: ${d.count}`
            );
          positionTooltip(event);
        })
        .on("mousemove", function (event) {
          positionTooltip(event);
        })
        .on("mouseleave", function () {
          d3.select(this).attr("opacity", 1);
          tooltip.style("opacity", 0);
        });

      mergedBars
        .transition()
        .duration(400)
        .attr("x", (d) => xScale(d.type))
        .attr("y", (d) => yScale(d.median))
        .attr("width", xScale.bandwidth())
        .attr("height", (d) => Math.max(0, height - yScale(d.median)))
        .attr("fill", (d) => getTypeColor(d.type));

      const valueLabels = labelsGroup
        .selectAll("text")
        .data(aggregated, (d) => d.type);

      valueLabels.exit().remove();

      const labelsEnter = valueLabels
        .enter()
        .append("text")
        .attr("class", "bar-value-label")
        .attr("text-anchor", "middle")
        .attr("x", (d) => xScale(d.type) + xScale.bandwidth() / 2)
        .attr("y", height - 4)
        .text((d) => formatWithUnit(d.median, activeMeta.unit));

      labelsEnter
        .merge(valueLabels)
        .transition()
        .duration(400)
        .attr("x", (d) => xScale(d.type) + xScale.bandwidth() / 2)
        .attr("y", (d) => yScale(d.median) - 6)
        .text((d) => formatWithUnit(d.median, activeMeta.unit));
    }

    render(statSelect.value, sortSelect.value);

    statSelect.addEventListener("change", () => render(statSelect.value, sortSelect.value));
    sortSelect.addEventListener("change", () => render(statSelect.value, sortSelect.value));
  })
  .catch((err) => {
    console.error("Failed to load metadata_pokemon.csv:", err);
    showError(
      'Could not load "metadata_pokemon.csv". Make sure you open barchart.html through a local web server (e.g., "python3 -m http.server") rather than opening barchart.html directly as a file.'
    );
  });