const TVMAZE_BASE = "https://api.tvmaze.com";

const searchForm = document.querySelector("#search-form");
const searchInput = document.querySelector("#show-search");
const searchButton = document.querySelector("#search-button");
const statusElement = document.querySelector("#status");
const resultsSection = document.querySelector("#search-results");
const showResults = document.querySelector("#show-results");
const resultCount = document.querySelector("#result-count");
const detailsSection = document.querySelector("#show-details");
const seasonSelect = document.querySelector("#season-select");
const episodeList = document.querySelector("#episode-list");
const episodeStatus = document.querySelector("#episode-status");
const failureDemoButton = document.querySelector("#failure-demo");

let selectedShow = null;
let episodes = [];
let currentEpisodeRequest = null;

function setStatus(message, kind = "normal") {
  statusElement.className = `status${kind === "error" ? " error" : ""}`;
  statusElement.replaceChildren();

  const paragraph = document.createElement("p");
  paragraph.textContent = message;
  statusElement.append(paragraph);

  statusElement.hidden = false;
}

function setErrorStatus(message, retryAction) {
  statusElement.className = "status error";
  statusElement.replaceChildren();

  const paragraph = document.createElement("p");
  paragraph.textContent = message;

  if (retryAction) {
    const retryButton = document.createElement("button");
    retryButton.type = "button";
    retryButton.className = "retry-button";
    retryButton.textContent = "Try again";
    retryButton.addEventListener("click", retryAction);
    statusElement.append(paragraph, retryButton);
  } else {
    statusElement.append(paragraph);
  }

  statusElement.hidden = false;
}

function stripHtml(html) {
  const template = document.createElement("template");
  template.innerHTML = html || "";
  return template.content.textContent.trim();
}

function premiereYear(show) {
  return show.premiered ? show.premiered.slice(0, 4) : "Year unknown";
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }
  return response.json();
}

async function searchShows(event) {
  event.preventDefault();

  const query = searchInput.value.trim();
  if (!query) {
    setStatus("Enter a show title to search.", "error");
    searchInput.focus();
    return;
  }

  searchButton.disabled = true;
  setStatus(`Loading results for "${query}"...`);
  resultsSection.hidden = true;
  detailsSection.hidden = true;
  showResults.replaceChildren();

  try {
    const matches = await fetchJson(
      `${TVMAZE_BASE}/search/shows?q=${encodeURIComponent(query)}`
    );

    if (!matches.length) {
      setStatus(`No shows matched "${query}". Try another title.`);
      resultCount.textContent = "";
      return;
    }

    setStatus(`${matches.length} ${matches.length === 1 ? "result" : "results"} found.`);
    renderSearchResults(matches);
  } catch (error) {
    console.error(error);
    setErrorStatus(
      "The show search could not be completed. Check your connection and try again.",
      () => searchShows(new Event("submit"))
    );
  } finally {
    searchButton.disabled = false;
  }
}

function renderSearchResults(matches) {
  showResults.replaceChildren();
  resultCount.textContent = `${matches.length} ${matches.length === 1 ? "match" : "matches"}`;
  resultsSection.hidden = false;

  for (const match of matches) {
    const show = match.show;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "show-result";
    button.dataset.showId = show.id;
    button.setAttribute("aria-label", `Select ${show.name}`);

    const image = document.createElement("img");
    if (show.image?.medium) {
      image.src = show.image.medium;
      image.alt = `Poster for ${show.name}`;
    } else {
      image.remove();
      const placeholder = document.createElement("span");
      placeholder.className = "show-result-placeholder";
      placeholder.setAttribute("aria-hidden", "true");
      placeholder.textContent = "NO POSTER";
      button.append(placeholder);
    }

    const copy = document.createElement("span");
    const title = document.createElement("strong");
    title.textContent = show.name;
    const details = document.createElement("span");
    const network = show.network?.name || show.webChannel?.name || "No network";
    details.textContent =
      `${premiereYear(show)} · ${show.language || "Language unknown"} · ` +
      `${show.genres?.join(", ") || "Genre unknown"} · ${network}`;

    copy.append(title, details);
    button.append(copy);

    if (show.image?.medium) {
      button.prepend(image);
    }

    button.addEventListener("click", () => selectShow(show, button));
    showResults.append(button);
  }
}

async function selectShow(show, selectedButton) {
  selectedShow = show;

  for (const button of showResults.querySelectorAll(".show-result")) {
    const isSelected = button === selectedButton;
    button.classList.toggle("selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  }

  renderShowSummary(show);
  detailsSection.hidden = false;
  seasonSelect.innerHTML = '<option value="all">All seasons</option>';
  episodes = [];
  renderEpisodes();

  await loadEpisodes(show.id);
  detailsSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderShowSummary(show) {
  document.querySelector("#show-title").textContent = show.name;

  const image = document.querySelector("#show-image");
  if (show.image?.original) {
    image.hidden = false;
    image.src = show.image.original;
    image.alt = `Poster for ${show.name}`;
  } else {
    image.hidden = true;
  }

  const network = show.network?.name || show.webChannel?.name || "Network unavailable";
  document.querySelector("#show-meta").textContent =
    `${premiereYear(show)} · ${show.language || "Language unknown"} · ${network} · ` +
    `${show.status || "Status unknown"}`;

  const genreList = document.querySelector("#show-genres");
  genreList.replaceChildren();
  const genres = show.genres?.length ? show.genres : ["Genre unknown"];
  for (const genre of genres) {
    const span = document.createElement("span");
    span.className = "genre";
    span.textContent = genre;
    genreList.append(span);
  }

  document.querySelector("#show-summary").textContent =
    stripHtml(show.summary) || "A summary is not available for this show.";
}

async function loadEpisodes(showId) {
  if (currentEpisodeRequest) {
    currentEpisodeRequest.abort();
  }

  currentEpisodeRequest = new AbortController();
  episodeStatus.hidden = false;
  episodeStatus.className = "status compact";
  episodeStatus.replaceChildren();
  episodeStatus.append(makeParagraph("Loading episodes..."));

  try {
    const response = await fetch(`${TVMAZE_BASE}/shows/${showId}/episodes`, {
      signal: currentEpisodeRequest.signal
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    episodes = await response.json();
    episodeStatus.hidden = true;
    populateSeasonSelect();
    renderEpisodes();
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error(error);
    episodes = [];
    renderEpisodes();
    episodeStatus.hidden = false;
    episodeStatus.className = "status compact error";
    episodeStatus.replaceChildren();
    episodeStatus.append(makeParagraph("Episodes could not be loaded."));

    const retryButton = document.createElement("button");
    retryButton.type = "button";
    retryButton.className = "retry-button";
    retryButton.textContent = "Try again";
    retryButton.addEventListener("click", () => loadEpisodes(selectedShow.id));
    episodeStatus.append(retryButton);
  }
}

function makeParagraph(text) {
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  return paragraph;
}

function populateSeasonSelect() {
  const seasons = [...new Set(episodes.map((episode) => episode.season))]
    .filter((season) => Number.isInteger(season))
    .sort((a, b) => a - b);

  seasonSelect.innerHTML = '<option value="all">All seasons</option>';
  for (const season of seasons) {
    const option = document.createElement("option");
    option.value = String(season);
    option.textContent = `Season ${season}`;
    seasonSelect.append(option);
  }
}

function renderEpisodes() {
  episodeList.replaceChildren();

  const chosenSeason = seasonSelect.value;
  const visibleEpisodes = chosenSeason === "all"
    ? episodes
    : episodes.filter((episode) => String(episode.season) === chosenSeason);

  const runtimes = visibleEpisodes
    .map((episode) => episode.runtime)
    .filter((runtime) => Number.isFinite(runtime));
  const totalRuntime = runtimes.reduce((sum, runtime) => sum + runtime, 0);
  const averageRuntime = runtimes.length
    ? Math.round(totalRuntime / runtimes.length)
    : 0;

  document.querySelector("#episode-total").textContent = visibleEpisodes.length;
  document.querySelector("#runtime-total").textContent = `${totalRuntime} min`;
  document.querySelector("#runtime-average").textContent =
    runtimes.length ? `${averageRuntime} min` : "Unavailable";

  if (!visibleEpisodes.length) {
    const empty = document.createElement("p");
    empty.textContent = episodes.length
      ? "No episodes match this season."
      : "Episode details are unavailable.";
    episodeList.append(empty);
  } else {
    for (const episode of visibleEpisodes) {
      const card = document.createElement("article");
      card.className = "episode-card";

      const number = document.createElement("span");
      number.className = "episode-number";
      number.textContent = `S${episode.season}E${episode.number || "?"}`;

      const copy = document.createElement("div");
      const title = document.createElement("h3");
      title.textContent = episode.name || "Episode title unavailable";
      const date = document.createElement("p");
      date.textContent = episode.airdate
        ? `Aired ${episode.airdate}`
        : "Air date unavailable";
      copy.append(title, date);

      const runtime = document.createElement("span");
      runtime.className = "episode-runtime";
      runtime.textContent =
        Number.isFinite(episode.runtime) ? `${episode.runtime} min` : "Runtime unavailable";

      card.append(number, copy, runtime);
      episodeList.append(card);
    }
  }

  drawSeasonChart(chosenSeason);
}

function drawSeasonChart(chosenSeason) {
  const canvas = document.querySelector("#season-chart");
  const context = canvas.getContext("2d");
  const chartText = document.querySelector("#chart-text");
  context.clearRect(0, 0, canvas.width, canvas.height);

  const counts = new Map();
  for (const episode of episodes) {
    counts.set(episode.season, (counts.get(episode.season) || 0) + 1);
  }

  const seasons = [...counts.keys()].sort((a, b) => a - b);
  if (!seasons.length) {
    context.fillStyle = "#68726c";
    context.font = "16px Arial";
    context.fillText("No season data available", 20, 140);
    chartText.textContent = "Episode count by season is unavailable.";
    canvas.setAttribute("aria-label", "Episode count by season is unavailable.");
    return;
  }

  const width = canvas.width;
  const height = canvas.height;
  const left = 70;
  const right = 30;
  const top = 28;
  const bottom = 55;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const maximum = Math.max(...counts.values(), 1);
  const slotWidth = chartWidth / seasons.length;
  const barWidth = Math.min(90, slotWidth * 0.58);

  context.font = "14px Arial";
  context.textAlign = "center";
  context.strokeStyle = "#d8d7cf";
  context.fillStyle = "#68726c";

  for (let value = 0; value <= maximum; value += Math.max(1, Math.ceil(maximum / 5))) {
    const y = top + chartHeight - (value / maximum) * chartHeight;
    context.beginPath();
    context.moveTo(left, y);
    context.lineTo(width - right, y);
    context.stroke();
    context.fillText(String(value), left - 24, y + 5);
  }

  const parts = [];
  seasons.forEach((season, index) => {
    const count = counts.get(season);
    const barHeight = (count / maximum) * chartHeight;
    const x = left + index * slotWidth + (slotWidth - barWidth) / 2;
    const y = top + chartHeight - barHeight;
    const isSelected = chosenSeason === String(season);

    context.fillStyle = isSelected ? "#1f6146" : "#b8c8ba";
    context.fillRect(x, y, barWidth, barHeight);
    context.fillStyle = "#18211d";
    context.font = "bold 14px Arial";
    context.fillText(String(count), x + barWidth / 2, y - 8);
    context.font = "14px Arial";
    context.fillText(`Season ${season}`, x + barWidth / 2, height - 20);

    parts.push(`Season ${season}: ${count} episodes`);
  });

  const textSummary = parts.join("; ") + ".";
  const selectedText = chosenSeason === "all"
    ? "All seasons are shown."
    : `Season ${chosenSeason} is highlighted.`;
  chartText.textContent = `${textSummary} ${selectedText}`;
  canvas.setAttribute("aria-label", `Episode count by season. ${textSummary} ${selectedText}`);
}

searchForm.addEventListener("submit", searchShows);
seasonSelect.addEventListener("change", renderEpisodes);

failureDemoButton.addEventListener("click", () => {
  episodes = [];
  renderEpisodes();
  episodeStatus.hidden = false;
  episodeStatus.className = "status compact error";
  episodeStatus.replaceChildren();
  episodeStatus.append(makeParagraph(
    "Simulated failure: the episode request could not be completed."
  ));

  const retryButton = document.createElement("button");
  retryButton.type = "button";
  retryButton.className = "retry-button";
  retryButton.textContent = "Clear demo";
  retryButton.addEventListener("click", () => {
    episodeStatus.hidden = true;
    if (selectedShow) loadEpisodes(selectedShow.id);
  });
  episodeStatus.append(retryButton);
});
