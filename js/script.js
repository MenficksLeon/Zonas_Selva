// --- 1. Inicializar el Mapa ---
var mymap = L.map('mapid').setView([-8.5, -75.0], 7);
console.log("Mapa inicializado.");

// Capa base de OpenStreetMap
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(mymap);
console.log("Capa base de OpenStreetMap añadida.");

// --- Variables para controlar la carga y acumular datos ---
var agencyCenters = {};
var geoJsonLayers = {}; // Para almacenar las capas GeoJSON por ciudad y poder limpiarlas
var loadedGeoJsonCount = 0;
var totalGeoJsonFiles = 3; // Asegúrate de que esto coincide con la cantidad de archivos GeoJSON que cargas

// --- Definición de los nuevos rangos de población y colores ---
// Hemos añadido tres nuevos grados (120k, 150k, 200k) y tres nuevos colores
const POPULATION_GRADES = [0, 5001, 20001, 40001, 70001, 100001, 120001, 150001, 200001];
const POPULATION_COLORS = [
    '#87CEEB',  // 0 - 5,000 (Celeste claro)
    '#00BFFF',  // 5,001 - 20,000 (Azul cielo)
    '#FFA500',  // 20,001 - 40,000 (Naranja)
    '#FF8C00',  // 40,001 - 70,000 (Naranja oscuro)
    '#FF4500',  // 70,001 - 100,000 (Rojo-Naranja)
    '#FF0000',  // 100,001 - 120,000 (Rojo intenso)
    '#B22222',  // 120,001 - 150,000 (Rojo ladrillo)
    '#8B0000',  // 150,001 - 200,000 (Rojo oscuro/Borgoña)
    '#690000'   // 200,001+ (Rojo muy oscuro/Granate)
];

// --- Función para obtener el color y radio del círculo según la población ---
function getCircleStyleByPopulation(population) {
    let fillColor, radius;

    for (let i = 0; i < POPULATION_GRADES.length; i++) {
        if (population >= POPULATION_GRADES[i]) {
            fillColor = POPULATION_COLORS[i];
            // Ajustar el radio de los círculos para que se adapten a la nueva segmentación.
            // Puedes afinar estos valores si no te convencen.
            if (i === 0) radius = 7;   // 0-5k
            else if (i === 1) radius = 9;  // 5k-20k
            else if (i === 2) radius = 11; // 20k-40k
            else if (i === 3) radius = 13; // 40k-70k
            else if (i === 4) radius = 15; // 70k-100k
            else if (i === 5) radius = 17; // 100k-120k
            else if (i === 6) radius = 19; // 120k-150k
            else if (i === 7) radius = 21; // 150k-200k
            else radius = 23;              // 200k+
        }
    }
    // Si la población es menor que el primer grado, usa el primer color y radio
    if (population < POPULATION_GRADES[0]) {
        fillColor = POPULATION_COLORS[0];
        radius = 7;
    }

    return {
        radius: radius,
        fillColor: fillColor,
        color: '#000', // Borde negro para visibilidad
        weight: 1,
        opacity: 1,
        fillOpacity: 0.8
    };
}


// --- Función para cargar y procesar los datos GeoJSON ---
function loadGeoJSON(filePath, agencyName) {
    console.log(`Intentando cargar GeoJSON: ${filePath}`);
    fetch(filePath)
        .then(response => {
            if (!response.ok) {
                throw new Error(`Error HTTP! Estado: ${response.status} para ${filePath}`);
            }
            return response.json();
        })
        .then(data => {
            console.log(`GeoJSON cargado y procesado para ${agencyName}:`, data);

            const currentGeoJsonLayer = L.geoJSON(data, {
                pointToLayer: function (feature, latlng) {
                    var element = feature.properties;
                    var layerElement;

                    // Obtener el estilo base (color y radio sugerido) según la población
                    const baseStyle = getCircleStyleByPopulation(element.Poblacion_Estimada_Numerica || 0);

                    if (element.Tipo_Elemento === "Agencia") {
                        agencyCenters[agencyName] = latlng; // Guarda la ubicación de la agencia

                        // Estilo para AGENCIAS: usa el color de su población, pero es más grande y marcado
                        layerElement = L.circleMarker(latlng, {
                            radius: 25,          // Radio grande para destacar la agencia
                            fillColor: baseStyle.fillColor, // Color basado en su propia población
                            color: '#000',       // Borde negro
                            weight: 4,           // Borde más grueso y prominente
                            opacity: 1,          // Opacidad total del borde
                            fillOpacity: 0.9     // Opacidad del relleno (un poco menos transparente)
                        });
                        console.log(`Agencia ${agencyName} convertida a marcador circular destacado con color de población.`);
                    } else {
                        // Aplica el estilo (color y radio) base para puntos normales
                        layerElement = L.circleMarker(latlng, baseStyle);
                        console.log(`Elemento ${element.Elemento} (${agencyName}) con población ${element.Poblacion_Estimada_Numerica} convertido a marcador circular con estilo dinámico.`);
                    }

                    // Contenido del popup
                    let popupContent = `<b>${element.Elemento}:</b><br>`;
                    if (element.Tipo_Elemento === "Agencia") {
                        popupContent += `<b>Centro de operaciones.</b><br>`;

                         if (element.Poblacion_Total_Centro) {
                             popupContent += `Población Total Ciudad <b>${element.Poblacion_Total_Centro.toLocaleString('es-PE')}</b><br>`;
                        }

                        if (element.Poblacion_Estimada) {
                             popupContent += `Población Total Estimada: <b>${element.Poblacion_Estimada.toLocaleString('es-PE')}</b><br>`;
                        }

                        if (element.Poblacion_Estimada_Numerica) {
                             popupContent += `Población Femenina Total Estimada (>18): <b>${element.Poblacion_Estimada_Numerica.toLocaleString('es-PE')}</b><br>`;
                        }
                    } else {
                        popupContent += `<b>Potencial Zona con actividad comercial.</b><br>`;

                        if (element.Poblacion_Estimada) {
                             popupContent += `Población Total Estimada: <b>${element.Poblacion_Estimada.toLocaleString('es-PE')}</b><br>`;
                        }

                        if (element.Poblacion_Estimada_Numerica) {
                            popupContent += `Población Femenina Total Estimada (>18): <b>${element.Poblacion_Estimada_Numerica.toLocaleString('es-PE')}</b><br>`;
                        }
                        
                        if (element.Distancia_KM) {
                        popupContent += `Distancia al centro: ${element.Distancia_KM} km.<br>`;
                        }
                        if (element.Metodos_Transporte) {
                        popupContent += `Métodos de transporte: ${element.Metodos_Transporte}.`;
                        }
                    }

                    layerElement.bindPopup(popupContent);
                    return layerElement;
                }
            });

            geoJsonLayers[agencyName] = currentGeoJsonLayer;
            currentGeoJsonLayer.addTo(mymap);

            loadedGeoJsonCount++;
            console.log(`Archivos GeoJSON cargados: ${loadedGeoJsonCount}/${totalGeoJsonFiles}`);
            if (loadedGeoJsonCount === totalGeoJsonFiles) {
                mymap.whenReady(function() {
                    console.log("Mapa Leaflet está listo. Invalidando tamaño.");
                    mymap.invalidateSize({pan: false, animate: false});
                    drawTracesAndLegend(); // Llama a esta función solo una vez, después de cargar todo
                });
            }
        })
        .catch(error => {
            console.error(`Error al cargar o procesar el GeoJSON para ${filePath}:`, error);
            loadedGeoJsonCount++;
            if (loadedGeoJsonCount === totalGeoJsonFiles) {
                mymap.whenReady(function() {
                    console.log("Mapa Leaflet está listo (con errores en carga de GeoJSON). Invalidando tamaño.");
                    mymap.invalidateSize({pan: false, animate: false});
                    drawTracesAndLegend();
                });
            }
        });
}

// --- Función para dibujar todos los trazos y la leyenda ---
function drawTracesAndLegend() {
    console.log("Todos los GeoJSON procesados (o errores manejados). Dibujando trazos y leyenda.");

    // Coordenadas de las agencias principales para el filtro y trazos
    const cityLocations = {
        'Iquitos': { lat: -3.74917, lng: -73.25389, zoom: 11 },
        'Tarapoto': { lat: -6.48833, lng: -76.36889, zoom: 11 },
        'Pucallpa': { lat: -8.37917, lng: -74.57722, zoom: 11 }
    };

    // Remover trazos existentes antes de dibujar nuevos
    mymap.eachLayer(function(layer) {
        if (layer instanceof L.Polyline) {
            mymap.removeLayer(layer);
        }
    });

    // Rutas a tus archivos GeoJSON
    const geoJsonFiles = {
        'Iquitos': 'data/iquitos_data.geojson',
        'Tarapoto': 'data/tarapoto_data.geojson',
        'Pucallpa': 'data/pucallpa_data.geojson'
    };

    // Dibujar trazos desde la agencia principal a cada punto de interés
    Object.keys(geoJsonFiles).forEach(city => {
        fetch(geoJsonFiles[city])
            .then(response => response.json())
            .then(data => {
                const agencyFeature = data.features.find(f => f.properties.Tipo_Elemento === "Agencia");
                if (agencyFeature && agencyCenters[city]) {
                    const agencyLatLng = agencyCenters[city];
                    data.features.forEach(feature => {
                        if (feature.properties.Tipo_Elemento !== "Agencia") {
                            const targetLatLng = L.latLng(feature.properties.Latitud, feature.properties.Longitud);
                            let traceColor;
                            if (city === 'Iquitos') traceColor = 'red';
                            else if (city === 'Tarapoto') traceColor = 'green';
                            else traceColor = 'blue';

                            L.polyline([agencyLatLng, targetLatLng], {
                                color: traceColor,
                                weight: 1.5,
                                dashArray: '5, 5'
                            }).addTo(mymap);
                            console.log(`Trazo de ${city} a ${feature.properties.Elemento} dibujado.`);
                        }
                    });
                } else {
                    console.warn(`No se pudo encontrar la agencia principal para ${city} o no se cargó correctamente para dibujar trazos.`);
                }
            })
            .catch(error => console.error(`Error al cargar GeoJSON para trazos de ${city}:`, error));
    });

    // Añadir la leyenda (termómetro)
    addPopulationLegend();

    // --- Configuración del filtro de ubicación ---
    const citySelect = document.getElementById('city-select');
    if (citySelect) {
        citySelect.addEventListener('change', function() {
            const selectedCity = this.value;
            if (selectedCity && cityLocations[selectedCity]) {
                const loc = cityLocations[selectedCity];
                mymap.setView([loc.lat, loc.lng], loc.zoom);
                console.log(`Cambiando vista del mapa a: ${selectedCity}`);
            } else if (selectedCity === "") {
                mymap.setView([-8.5, -75.0], 7);
                console.log("Volviendo a la vista global del mapa.");
            }
        });
    } else {
        console.error("Elemento #city-select no encontrado. Asegúrate de que esté en tu HTML.");
    }
}

// --- Función para añadir la leyenda (el "termómetro" de población) ---
function addPopulationLegend() {
    var existingLegend = document.querySelector('.info.legend');
    if (existingLegend) {
        existingLegend.remove();
    }

    var legend = L.control({position: 'bottomright'}); // Posición de la leyenda

    legend.onAdd = function (map) {
        var div = L.DomUtil.create('div', 'info legend');

        div.innerHTML += '<h4>Población Femenina<br>(>18 Años)</h4>';

        // La barra de gradiente (el "termómetro")
        // Genera el string del gradiente directamente desde los colores definidos
        let gradientColorsString = POPULATION_COLORS.join(', ');
        div.innerHTML += `<div class="gradient-bar" style="background: linear-gradient(to right, ${gradientColorsString});"></div>`;

        // Las etiquetas numéricas para el gradiente
        let labelsDiv = L.DomUtil.create('div', 'labels');

        // Añadir la primera etiqueta (0)
        labelsDiv.innerHTML += `<span>${POPULATION_GRADES[0].toLocaleString('es-PE')}</span>`;

        // Añadir las etiquetas intermedias (límites superiores -1)
        for (let i = 1; i < POPULATION_GRADES.length; i++) {
            // Asegurarse de que el último rango tenga '+' y los anteriores tengan el formato correcto
            if (i === POPULATION_GRADES.length - 1) {
                labelsDiv.innerHTML += `<span>${POPULATION_GRADES[i].toLocaleString('es-PE')}+</span>`;
            } else {
                labelsDiv.innerHTML += `<span>${(POPULATION_GRADES[i] - 1).toLocaleString('es-PE')}</span>`;
            }
        }

        div.appendChild(labelsDiv);

        // Nota para las agencias destacadas
        div.innerHTML += '<p style="font-size: 0.8em; margin-top: 10px; margin-bottom: 0;">Los círculos grandes y con borde más oscuro indican agencias principales.</p>';

        return div;
    };
    legend.addTo(mymap);
    console.log("Leyenda de población (termómetro) añadida.");
}

// --- Cargar los GeoJSON para cada ciudad ---
loadGeoJSON('data/iquitos_data.geojson', 'Iquitos');
loadGeoJSON('data/tarapoto_data.geojson', 'Tarapoto');
loadGeoJSON('data/pucallpa_data.geojson', 'Pucallpa');