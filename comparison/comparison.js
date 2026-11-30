// CSE 478 - Pokemon Size Comparison

const comparison = d3.select("#comparison");
const pokemonSelect = d3.select("#pokemonSelect");
const pokemonSearch = d3.select("#pokemonSearch");



const objectSelect = d3.select("#objectSelect");

let selectedPokemon = null;
let selectedObject = null;

function updateComparison() {
    if (selectedPokemon && selectedObject) {
        displayComparison(selectedPokemon, selectedObject);
    }
}

// load real-world objects
d3.csv("real_world.csv").then(data => {

    const objects = data.map(d => ({
        id: +d.id,
        name: d.name ?? d.Name,
        height: +(d.height ?? d.Height),
        image: d.image ?? d.Image
    }));

    // populate object dropdown
    objectSelect.selectAll("option")
        .data(objects)
        .join("option")
        .attr("value", d => d.id)
        .text(d => d.name);

    // default to first object (Human)
    selectedObject = objects[0];
    updateComparison();

    // update when object changes
    objectSelect.on("change", function() {
        selectedObject = objects.find(d => d.id === +this.value);
        updateComparison();
    });

}).catch(error => {
    console.error("Error loading real-world data:", error);
});





// load pokemon dataset
d3.csv("../scatterplot/metadata_pokemon.csv").then(data => {

    // convert csv values
    const pokemon = data.map(d => ({
        id: +d.id,
        name: d.name,
        height: +d.height / 10,
        weight: +d.weight / 10
    })).filter(d => d.id > 0 && d.height > 0);

    // sort pokemon by pokedex number
    pokemon.sort((a, b) => a.id - b.id);

    // add pokemon to dropdown
    // update dropdown based on search
    function updateDropdown(search = "") {

        const filtered = pokemon.filter(d =>
            d.name.toLowerCase().startsWith(search.toLowerCase())
        );

        pokemonSelect.selectAll("option")
            .data(filtered, d => d.id)
            .join("option")
            .attr("value", d => d.id)
            .text(d => `#${d.id} ${d.name}`);
    }

    // show all pokemon initially
    updateDropdown();

    // filter dropdown as user types
    pokemonSearch.on("input", function() {
        updateDropdown(this.value.trim());
    });


    // update comparison when selection changes
    pokemonSelect.on("change", function() {
        const selected = pokemon.find(d => d.id === +this.value);
        if (selected) {
            selectedPokemon = selected;
            updateComparison();            
        }
    });

    // display pikachu by default
    const pikachu = pokemon.find(d => d.id === 25);
    const initialPokemon = pikachu || pokemon[0];

    if (initialPokemon) {
        pokemonSelect.property("value", initialPokemon.id);
        selectedPokemon = initialPokemon;
        updateComparison();
    }

}).catch(error => {
    console.error("Error loading Pokemon dataset:", error);
});






// load an image and crop away its transparent edges, so the visible
// artwork (not the empty padding) is what gets scaled to true height
async function loadTrimmedImage(src) {

    const img = new Image();
    img.src = src;
    await img.decode();

    // draw original image onto a canvas
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);

    // read pixel transparency
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = pixels.data;

    let minX = canvas.width;
    let minY = canvas.height;
    let maxX = -1;
    let maxY = -1;

    // find the boundaries of visible pixels
    for (let y = 0; y <canvas.height; y++) {
        for (let x = 0; x <canvas.width; x++) {

            const alpha = data[(y * canvas.width + x) * 4 + 3];

            if (alpha > 10) {
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
                minY = Math.min(minY, y);
                maxY = Math.max(maxY, y);
            }
        }
    }

    // skip images with no visible pixels
    if (maxX < minX || maxY < minY) return null;

    const cropWidth = maxX - minX + 1;
    const cropHeight = maxY - minY + 1;

    // create cropped canvas
    const cropped = document.createElement("canvas");
    cropped.width = cropWidth;
    cropped.height = cropHeight;

    cropped.getContext("2d").drawImage(
        canvas,
        minX, minY, cropWidth, cropHeight,
        0, 0, cropWidth, cropHeight
    );

    return cropped;
}



// each new selection gets a number, so a slow image from an older
// selection never gets drawn over a newer one
let renderCount = 0;

async function displayComparison(pokemon, object) {

    const render = ++renderCount;

    const pokemonUrl = `images/${pokemon.id}.png`;
    const objectUrl = `real_world_images/${object.image}`;

    const [pokemonImg, objectImg] = await Promise.all([
        loadTrimmedImage(pokemonUrl).catch(error => {
            console.error("Could not load Pokémon image:", error);
            return null;
        }),
        loadTrimmedImage(objectUrl).catch(error => {
            console.error("Could not load real-world image:", error);
            return null;
        })
    ]);

    if (render !== renderCount) return;

    const maxHeight = 450;
    const itemWidth = 340;

    // find the taller object and add 10% headroom
    const tallest = Math.max(pokemon.height, object.height);
    let scale = maxHeight / (tallest * 1.1);

    // wide artwork (like Wailord) can't fit its column at this scale,
    // so shrink the whole scene, axis included, until both images fit.
    // that keeps both drawn at their true height.
    [[pokemonImg, pokemon.height], [objectImg, object.height]].forEach(([img, h]) => {
        if (!img) return;
        const drawnWidth = h * scale * (img.width / img.height);
        if (drawnWidth > itemWidth) scale *= itemWidth / drawnWidth;
    });

    // the axis covers the full drawing area at the final scale
    const axisMax = maxHeight / scale;

    comparison.selectAll("*").remove();


    // create dynamic y axis
    const axisHeight = maxHeight;

    const yScale = d3.scaleLinear()
        .domain([0, axisMax])
        .range([axisHeight, 0]);

    const axisSvg = comparison.append("svg")
        .attr("id", "height-axis")
        .attr("width", 90)
        .attr("height", axisHeight);

    // axis ticks
    axisSvg.append("g")
        .attr("transform", "translate(82,0)")
        .call(d3.axisLeft(yScale).ticks(8));

    // axis label
    axisSvg.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -axisHeight / 2)
        .attr("y", 14)
        .attr("text-anchor", "middle")
        .attr("font-size", "14px")
        .text("Height (m)");

    // move bottom tick label slightly upward
    axisSvg.selectAll(".tick text")
        .filter(d => d === 0)
        .attr("dy", "-0.2em");


    // pokemon image
    const pokemonDiv = comparison.append("div")
        .attr("class", "item");

    const pokemonFigure = pokemonDiv.append("div")
        .attr("class", "figure");


    placeImage(pokemonImg, pokemonFigure, pokemon.height * scale);


    pokemonDiv.append("p")
        .text(`${pokemon.name}: ${pokemon.height} m`);




    // real-world object comparison
    const objectDiv = comparison.append("div")
        .attr("class", "item");

    const objectFigure = objectDiv.append("div")
        .attr("class", "figure");


    placeImage(objectImg, objectFigure, object.height * scale);


    objectDiv.append("p")
        .text(`${object.name}: ${object.height} m`);

}


// draw a trimmed image at an exact pixel height, keeping its shape
function placeImage(img, container, height) {
    if (!img) return;
    img.style.height = height + "px";
    img.style.width = (height * img.width / img.height) + "px";
    img.style.maxWidth = "none"; // the scale above already makes it fit
    container.node().appendChild(img);
}
