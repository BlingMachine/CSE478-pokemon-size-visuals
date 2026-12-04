# The True Size of a Pokémon

**CSE 478 – Data Visualization | Arizona State University**

**Team Members:** Nicholas Bissell, Maximus Cristian, Bryce Harger, and Swastik Sahoo

## Project Overview

Have you ever wondered how big Pokémon would actually be in real life? This project explores the heights and weights of 998 Pokémon using interactive data visualizations. By examining Pokémon measurements, types, and generations, we investigate unusual size differences and compare fictional creatures with familiar real-world objects.

The website is designed as an interactive scrollytelling experience, allowing users to explore five different visualizations while following a guided narrative.

## Visualizations

1. **Height vs. Weight Scatterplot:** Compares Pokémon measurements using logarithmic axes. Includes interactive type highlighting, tooltips, and scroll-triggered Pokémon annotations.
2. **Size by Type Bar Chart:** Compares median height and weight across different Pokémon types.
3. **Generation Line Chart:** Explores how Pokémon sizes have changed across nine generations.
4. **Type and Generation Heatmap:** Examines relationships between Pokémon types, generations, and their measurements.
5. **Pokémon vs. Real World Comparison:** Allows users to compare Pokémon artwork against real-world animals, people, and objects using a dynamically adjusted height scale.

## Technologies

- HTML and CSS for the website structure and styling
- JavaScript and D3.js v7 for interactive data visualization
- CSV files for Pokémon and real world measurement data
- GitHub Pages for website hosting

## Running the Project Locally

The website can be run using VSCode and the Live Server extension.

1. Download or clone this GitHub repository.
2. Open the project folder in VSCode.
3. Install the **Live Server** extension if it is not already installed.
4. Right-click the root `index.html` file.
5. Select **Open with Live Server**.

The website will open in your browser.

No npm installation or additional build process is required.

## Datasets

The project uses the following datasets:

- **metadata_pokemon.csv:** Pokémon measurements, types, and Pokédex information.
- **real_world.csv:** Real world object and animal height measurements compiled by the team.

Copies of both datasets are provided in the `data/` directory.

The Pokémon measurements were converted from decimeters and hectograms to meters and kilograms.

## Data Sources and References

- [Full Pokémons and Moves Datasets – Kaggle](https://www.kaggle.com/datasets/thiagoamancio/full-pokemons-and-moves-datasets/data)
- [PokéAPI Sprites Repository](https://github.com/PokeAPI/sprites)
- [Official Pokémon Pokédex](https://www.pokemon.com/us/pokedex)
- [PokéAPI](https://pokeapi.co/)
- [Dimensions.com](https://www.dimensions.com/)
- [D3.js](https://d3js.org/)

Pokémon names, characters, and artwork belong to their respective rights holders, including Nintendo, Creatures Inc., and GAME FREAK. Artwork is used for a non-commercial educational project.

## Website

Live website: https://blingmachine.github.io/CSE478-pokemon-size-visuals/ 

## Project Information

This project was developed for CSE 478 at Arizona State University, following the technical requirements of the PacificVis 2027 Visual Data Storytelling Contest.

The visualizations, interactive controls, and narrative integration were developed by the project team.