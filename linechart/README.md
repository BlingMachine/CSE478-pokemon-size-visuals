# Line chart: median size by generation

From the proposal ("median height/weight across generations 1-9") and the Brainstorm sheet
("line chart + type toggles", one Height / Weight / Density dropdown).

Open `linechart/linechart.html` with Live Server from the repo root. It reads `../scatterplot/metadata_pokemon.csv`.

## What it does

- Black line: median of all Pokémon introduced in each generation. Click type buttons to add up to 5 type lines
  (same 18 colors as the scatterplot). "Clear types" removes them.
- Dropdown switches between height, weight, and density (weight ÷ height³). Log y-axis that refits to the lines shown.
- Hover a point: median, how many Pokémon, and the tallest / heaviest / densest one.
- Hollow points = fewer than 3 Pokémon. Gaps = that type has no Pokémon in that generation.
- Generation comes from Pokédex number (Gen 1 = #1-151 ... Gen 9 = #906-1025). Gen 9 is marked partial because
  the dataset stops at #998.

Takeaway for the story: overall median height stays 0.8-1.1 m in every generation, but Bug types shrank
from 1.0 m (Gen 1) to 0.3 m (Gen 9).

## Hooking it up to the other charts

```js
lineChart.showType("Ghost");      // e.g. when a type is picked in another chart
lineChart.setMeasure("weight");   // "height", "weight" or "density"
lineChart.clearTypes();
```
