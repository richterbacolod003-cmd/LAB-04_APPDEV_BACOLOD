const requestForm = document.getElementById("requestForm");
const requestList = document.getElementById("requestList");
const message = document.getElementById("message");
const studentNameInput = document.getElementById("studentName");
const locationInput = document.getElementById("location");

// Search & Filter elements
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");

// Details View elements
const detailsPanel = document.getElementById("detailsPanel");
const detailRef = document.getElementById("detailRef");
const detailStudent = document.getElementById("detailStudent");
const detailDate = document.getElementById("detailDate");
const detailLocation = document.getElementById("detailLocation");
const detailDescription = document.getElementById("detailDescription");
const detailStatusSelect = document.getElementById("detailStatusSelect");
const closeDetailsBtn = document.getElementById("closeDetailsBtn");

// Weather API elements
const weatherQueryInput = document.getElementById("weatherQueryInput");
const refreshWeatherBtn = document.getElementById("refreshWeatherBtn");
const weatherStatus = document.getElementById("weatherStatus");

const STORAGE_KEY = "studentHelpDeskRequests";
const DEFAULT_WEATHER_LOCATION = "Valencia, Philippines";
let selectedReference = null;

// --- 1. WEATHER API INTEGRATION (OPEN-METEO) ---
function getWeatherDescription(code) {
    const weatherCodes = {
        0: "Clear sky",
        1: "Mainly clear",
        2: "Partly cloudy",
        3: "Overcast",
        45: "Fog",
        48: "Depositing rime fog",
        51: "Light drizzle",
        53: "Moderate drizzle",
        55: "Dense drizzle",
        61: "Slight rain",
        63: "Moderate rain",
        65: "Heavy rain",
        71: "Slight snow",
        73: "Moderate snow",
        75: "Heavy snow",
        80: "Rain showers",
        81: "Moderate rain showers",
        82: "Violent rain showers",
        95: "Thunderstorm",
        96: "Thunderstorm with slight hail",
        99: "Thunderstorm with heavy hail"
    };
    return weatherCodes[code] || `Weather code ${code}`;
}

async function fetchWeatherForLocation(rawQuery) {
    const query = (rawQuery || "").trim() || DEFAULT_WEATHER_LOCATION;
    weatherQueryInput.value = query;
    weatherStatus.textContent = `Checking weather for ${query}...`;

    try {
        // Step 1: Geocode the place name to latitude & longitude
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
        const geoResponse = await fetch(geoUrl);
        if (!geoResponse.ok) {
            throw new Error("Geocoding request failed");
        }
        const geoData = await geoResponse.json();

        if (!geoData.results || geoData.results.length === 0) {
            weatherStatus.textContent = `Location "${query}" not found for weather.`;
            return;
        }

        const place = geoData.results[0];
        const placeLabel = [place.name, place.admin1, place.country]
            .filter(Boolean)
            .join(", ");

        // Step 2: Fetch current weather using coordinates
        const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`;
        const weatherResponse = await fetch(forecastUrl);
        if (!weatherResponse.ok) {
            throw new Error("Forecast request failed");
        }
        const weatherData = await weatherResponse.json();
        const current = weatherData.current;

        const condition = getWeatherDescription(current.weather_code);
        const temp = current.temperature_2m;
        const humidity = current.relative_humidity_2m;
        const wind = current.wind_speed_10m;

        weatherStatus.textContent = `${placeLabel}: ${temp}°C, ${condition} | Humidity ${humidity}% | Wind ${wind} km/h`;
    } catch (error) {
        console.error("Weather API error:", error);
        weatherStatus.textContent = "Unable to load weather right now.";
    }
}

refreshWeatherBtn.addEventListener("click", function() {
    fetchWeatherForLocation(weatherQueryInput.value);
});

weatherQueryInput.addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
        event.preventDefault();
        fetchWeatherForLocation(weatherQueryInput.value);
    }
});

// Optional: update weather when a city/place is typed into the lab location field
locationInput.addEventListener("change", function() {
    if (locationInput.value.trim()) {
        fetchWeatherForLocation(locationInput.value.trim());
    }
});

// --- 2. STORAGE HELPERS ---
function getRequests() {
    try {
        const savedData = localStorage.getItem(STORAGE_KEY);
        const requests = savedData ? JSON.parse(savedData) : [];
        return Array.isArray(requests) ? requests : [];
    } catch (error) {
        console.error("Unable to read saved requests:", error);
        return [];
    }
}

function saveRequests(requests) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
        return true;
    } catch (error) {
        console.error("Unable to save requests:", error);
        return false;
    }
}

function generateReferenceNumber() {
    return "SH-" + Date.now().toString(36).toUpperCase()
        + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
}

function getStatusBadgeClass(status) {
    if (status === "Pending") return "badge badge-pending";
    if (status === "In Progress") return "badge badge-in-progress";
    if (status === "Resolved") return "badge badge-resolved";
    return "badge";
}

// --- 3. DISPLAY, SEARCH & STATUS FILTER ---
function displayRequests() {
    const allRequests = getRequests();
    const searchQuery = searchInput.value.trim().toLowerCase();
    const selectedStatus = statusFilter.value;

    const filteredRequests = allRequests.filter(function(req) {
        const matchesSearch =
            req.reference.toLowerCase().includes(searchQuery) ||
            req.category.toLowerCase().includes(searchQuery);

        const matchesStatus =
            selectedStatus === "All" || req.status === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    requestList.replaceChildren();

    if (filteredRequests.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 5;
        cell.textContent = allRequests.length === 0
            ? "No requests have been submitted yet."
            : "No matching requests found.";
        row.appendChild(cell);
        requestList.appendChild(row);
        return;
    }

    filteredRequests.forEach(function(request) {
        const row = document.createElement("tr");
        row.className = "clickable-row";
        if (request.reference === selectedReference) {
            row.classList.add("selected-row");
        }

        row.addEventListener("click", function() {
            showRequestDetails(request.reference);
        });

        const values = [
            request.reference,
            request.studentName,
            request.category,
            request.priority
        ];

        values.forEach(function(value) {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const statusCell = document.createElement("td");
        const badge = document.createElement("span");
        badge.className = getStatusBadgeClass(request.status);
        badge.textContent = request.status;
        statusCell.appendChild(badge);
        row.appendChild(statusCell);

        requestList.appendChild(row);
    });
}

// --- 4. REQUEST DETAILS VIEW ---
function showRequestDetails(reference) {
    const requests = getRequests();
    const request = requests.find(r => r.reference === reference);

    if (!request) return;

    selectedReference = reference;
    detailRef.textContent = request.reference;
    detailStudent.textContent = request.studentName;
    detailLocation.textContent = request.location;
    detailDescription.textContent = request.description;
    detailStatusSelect.value = request.status;

    const dateObj = new Date(request.submittedAt);
    detailDate.textContent = isNaN(dateObj)
        ? request.submittedAt
        : dateObj.toLocaleString();

    detailsPanel.classList.remove("hidden");
    displayRequests();
}

detailStatusSelect.addEventListener("change", function() {
    if (!selectedReference) return;

    const requests = getRequests();
    const target = requests.find(r => r.reference === selectedReference);
    if (target) {
        target.status = detailStatusSelect.value;
        saveRequests(requests);
        displayRequests();
    }
});

closeDetailsBtn.addEventListener("click", function() {
    selectedReference = null;
    detailsPanel.classList.add("hidden");
    displayRequests();
});

// Event listeners for Search & Filter
searchInput.addEventListener("input", displayRequests);
statusFilter.addEventListener("change", displayRequests);

// --- 5. FORM SUBMISSION ---
requestForm.addEventListener("submit", function(event) {
    event.preventDefault();

    const studentName = studentNameInput.value.trim();
    const category = document.getElementById("category").value;
    const priority = document.getElementById("priority").value;
    const location = locationInput.value.trim();
    const description = document.getElementById("description").value.trim();

    if (!studentName || !category || !priority || !location || !description) {
        message.textContent = "Please complete all required fields.";
        return;
    }

    const request = {
        reference: generateReferenceNumber(),
        studentName: studentName,
        category: category,
        priority: priority,
        location: location,
        description: description,
        status: "Pending",
        submittedAt: new Date().toISOString()
    };

    const requests = getRequests();
    requests.unshift(request);

    if (!saveRequests(requests)) {
        message.textContent = "Unable to save the request. Check browser storage settings.";
        return;
    }

    message.textContent = "Request submitted successfully! Reference number: " + request.reference;

    requestForm.reset();
    displayRequests();
});

requestForm.addEventListener("reset", function() {
    message.textContent = "";
});

// Initial render
fetchWeatherForLocation(DEFAULT_WEATHER_LOCATION);
displayRequests();