
interface Movie {
  id: string
  title: string
  year: string
  type: "movie" | "series"
  poster: string
  rating: number
  plot?: string
}

interface StreamingProvider {
  id: string
  name: string
  category: "best" | "alternative"
}

const STREAMING_PROVIDERS: StreamingProvider[] = [
  { id: "autoembed", name: "AutoEmbed - Ads", category: "best" },
  { id: "autoembed2", name: "AutoEmbed 2 - Ads", category: "alternative" },
]

const OMDB_API_KEY = "2f865358"
const OMDB_BASE_URL = "https://www.omdbapi.com"

function getProxiedPosterUrl(originalUrl: string): string {
  if (!originalUrl || originalUrl === "N/A") {
    return `/placeholder.svg?height=400&width=300&text=No+Poster`
  }

  // Use a CORS proxy to bypass Amazon's restrictions
  return `https://api.allorigins.win/raw?url=${encodeURIComponent(originalUrl)}`
}

function parseRating(imdbRating: string): number {
  const rating = Number.parseFloat(imdbRating)
  return isNaN(rating) ? 0 : rating
}

async function fetchPopularMovies(): Promise<Movie[]> {
  const movieTitles = [
    "The Shawshank Redemption",
    "The Godfather",
    "The Dark Knight",
    "Pulp Fiction",
    "The Lord of the Rings: The Return of the King",
    "Forrest Gump",
    "Inception",
    "The Matrix",
    "Interstellar",
    "Spirited Away",
    "Parasite",
    "Gladiator",
    "Whiplash",
    "Joker",
    "Avengers: Endgame",
    "Spider-Man: No Way Home",
    "The Batman",
    "Top Gun: Maverick",
    "Black Panther",
    "Dune",
    "No Time to Die",
    "Fast X",
    "John Wick: Chapter 4",
    "Avatar: The Way of Water",
  ]

  const tvTitles = [
    "Breaking Bad",
    "Game of Thrones",
    "Chernobyl",
    "The Wire",
    "Avatar: The Last Airbender",
    "Rick and Morty",
    "The Queen's Gambit",
    "The Mandalorian",
    "Stranger Things",
    "The Witcher",
    "House of the Dragon",
    "Wednesday",
    "Squid Game",
    "Arcane",
    "Attack on Titan",
  ]

  const allTitles = [...movieTitles, ...tvTitles]
  const movies: Movie[] = []

  console.log("[v0] Fetching movies from OMDb API...")

  for (const title of allTitles) {
    try {
      const response = await fetch(`${OMDB_BASE_URL}/?apikey=${OMDB_API_KEY}&t=${encodeURIComponent(title)}`)
      const data = await response.json()

      if (data.Response === "True") {
        const posterUrl = getProxiedPosterUrl(data.Poster)
        console.log(`[v0] Poster URL for ${title} : ${posterUrl}`)

        movies.push({
          id: data.imdbID,
          title: data.Title,
          year: data.Year,
          type: data.Type === "series" ? "series" : "movie",
          poster: posterUrl,
          rating: parseRating(data.imdbRating),
          plot: data.Plot,
        })
      }
    } catch (error) {
      console.error(`[v0] Error fetching ${title}:`, error)
    }
  }

  console.log(`[v0] Fetched ${movies.length} movies/shows`)
  return movies
}

async function searchContent(query: string): Promise<Movie[]> {
  if (!query.trim()) return []

  try {
    const response = await fetch(`${OMDB_BASE_URL}/?apikey=${OMDB_API_KEY}&s=${encodeURIComponent(query)}`)
    const data = await response.json()

    if (data.Response === "True" && data.Search) {
      return data.Search.slice(0, 10).map((item: any) => ({
        id: item.imdbID,
        title: item.Title,
        year: item.Year,
        type: item.Type === "series" ? "series" : "movie",
        poster: getProxiedPosterUrl(item.Poster),
        rating: 0,
        plot: "",
      }))
    }
  } catch (error) {
    console.error("[v0] Search error:", error)
  }

  return []
}

// New function to fetch series details
async function fetchSeriesDetails(imdbId: string) {
    try {
        const response = await fetch(`${OMDB_BASE_URL}/?apikey=${OMDB_API_KEY}&i=${imdbId}&plot=full`)
        const data = await response.json()

        if (data.Response === "True" && data.Type === "series") {
            return {
                totalSeasons: parseInt(data.totalSeasons),
                // OMDb API doesn't directly give episode count per season in one go.
                // We'll fetch individual season details when a season is selected.
            }
        }
    } catch (error) {
        console.error(`[v0] Error fetching series details for ${imdbId}:`, error)
    }
    return { totalSeasons: 0 }
}

async function fetchSeasonDetails(imdbId: string, season: number) {
    try {
        const response = await fetch(`${OMDB_BASE_URL}/?apikey=${OMDB_API_KEY}&i=${imdbId}&Season=${season}`)
        const data = await response.json()

        if (data.Response === "True" && data.Episodes) {
            return data.Episodes.length
        }
    } catch (error) {
        console.error(`[v0] Error fetching season details for ${imdbId}, Season ${season}:`, error)
    }
    return 0
}

function getStreamingUrl(
  imdbId: string,
  provider: string,
  type: "movie" | "series",
  season = 1,
  episode = 1,
): string {
  const baseUrl = "https://player.autoembed.cc/embed"

  if (type === "series") {
    return `${baseUrl}/tv/${imdbId}/${season}/${episode}`
  } else {
    return `${baseUrl}/movie/${imdbId}`
  }
}

document.addEventListener("DOMContentLoaded", async () => {
    const contentGrid = document.getElementById("content-grid")
    const detailView = document.getElementById("detail-view")

    let popularContent = await fetchPopularMovies()
    displayContent(popularContent, contentGrid)

    const searchInput = document.getElementById("search-input") as HTMLInputElement
    const searchButton = document.getElementById("search-button")

    searchButton?.addEventListener("click", performSearch)
    searchInput?.addEventListener("keypress", (event) => {
        if (event.key === "Enter") {
            performSearch()
        }
    })

    async function performSearch() {
        const query = searchInput.value.trim()
        if (query) {
            const searchResults = await searchContent(query)
            if (contentGrid) contentGrid.style.display = "grid"
            if (detailView) detailView.style.display = "none"
            displayContent(searchResults, contentGrid)
        } else {
            // If search query is empty, display popular movies again
            let popularContent = await fetchPopularMovies()
            if (contentGrid) contentGrid.style.display = "grid"
            if (detailView) detailView.style.display = "none"
            displayContent(popularContent, contentGrid)
        }
    }
})

function displayContent(content: Movie[], container: HTMLElement) {
    container.innerHTML = ""
    content.forEach(item => {
        const card = document.createElement("div")
        card.classList.add("movie-card")
        card.dataset.imdbId = item.id
        card.dataset.type = item.type

        card.innerHTML = `
            <img src="${item.poster}" alt="${item.title}">
            <h3>${item.title}</h3>
            <p>${item.year} | Rating: ${item.rating}</p>
        `
        card.addEventListener("click", () => showDetailView(item))
        container.appendChild(card)
    })
}

async function showDetailView(item: Movie) {
    const contentGrid = document.getElementById("content-grid")
    const detailView = document.getElementById("detail-view")

    if (contentGrid) contentGrid.style.display = "none"
    if (detailView) detailView.style.display = "block"

    detailView.innerHTML = `
        <button id="back-button">Back to List</button>
        <h2>${item.title} (${item.year})</h2>
        <p><strong>Rating:</strong> ${item.rating}</p>
        <p><strong>Plot:</strong> ${item.plot}</p>
        <img src="${item.poster}" alt="${item.title}">
        <div id="streaming-options">
            <h3>Stream Now:</h3>
            ${STREAMING_PROVIDERS.map(provider => `
                <button class="stream-button" data-provider-id="${provider.id}">${provider.name}</button>
            `).join("")}
        </div>
        <div id="stream-player"></div>
    `
    document.getElementById("back-button")?.addEventListener("click", () => {
        if (contentGrid) contentGrid.style.display = "grid"
        if (detailView) detailView.style.display = "none"
        // Clear stream player when going back
        const streamPlayer = document.getElementById("stream-player")
        if (streamPlayer) streamPlayer.innerHTML = ""
    })

    document.querySelectorAll(".stream-button").forEach(button => {
        button.addEventListener("click", (event) => {
            const providerId = (event.target as HTMLElement).dataset.providerId
            if (providerId) {
                // For now, let's assume season 1, episode 1 for series until we implement selection
                const streamUrl = getStreamingUrl(item.id, providerId, item.type, 1, 1)
                const streamPlayer = document.getElementById("stream-player")
                if (streamPlayer) {
                    streamPlayer.innerHTML = `<iframe src="${streamUrl}" frameborder="0" allowfullscreen></iframe>`
                }
            }
        })
    })

    // If it's a series, fetch seasons and episodes (will be implemented in a later task)
    if (item.type === "series") {
        // Placeholder for series specific UI
        const streamingOptionsDiv = document.getElementById("streaming-options")
        if (streamingOptionsDiv) {
            const seriesUi = document.createElement("div")
            seriesUi.innerHTML = `
                <label for="season-select">Season:</label>
                <select id="season-select"></select>
                <label for="episode-select">Episode:</label>
                <select id="episode-select"></select>
            `
            streamingOptionsDiv.appendChild(seriesUi)

            const seasonSelect = document.getElementById("season-select") as HTMLSelectElement
            const episodeSelect = document.getElementById("episode-select") as HTMLSelectElement
            const streamPlayer = document.getElementById("stream-player")

            const seriesDetails = await fetchSeriesDetails(item.id)
            for (let i = 1; i <= seriesDetails.totalSeasons; i++) {
                const option = document.createElement("option")
                option.value = i.toString()
                option.textContent = `Season ${i}`
                seasonSelect.appendChild(option)
            }

            const updateEpisodeDropdown = async () => {
                const selectedSeason = parseInt(seasonSelect.value)
                const totalEpisodes = await fetchSeasonDetails(item.id, selectedSeason)
                episodeSelect.innerHTML = ""
                for (let i = 1; i <= totalEpisodes; i++) {
                    const option = document.createElement("option")
                    option.value = i.toString()
                    option.textContent = `Episode ${i}`
                    episodeSelect.appendChild(option)
                }
                // Update stream when season/episode changes
                updateStreamPlayer()
            }

            const updateStreamPlayer = () => {
                const selectedProvider = document.querySelector(".stream-button.active") as HTMLElement
                if (selectedProvider) {
                    const providerId = selectedProvider.dataset.providerId
                    const selectedSeason = parseInt(seasonSelect.value)
                    const selectedEpisode = parseInt(episodeSelect.value)
                    if (providerId && !isNaN(selectedSeason) && !isNaN(selectedEpisode)) {
                        const streamUrl = getStreamingUrl(item.id, providerId, item.type, selectedSeason, selectedEpisode)
                        if (streamPlayer) {
                            streamPlayer.innerHTML = `<iframe src="${streamUrl}" frameborder="0" allowfullscreen></iframe>`
                        }
                    }
                }
            }

            seasonSelect.addEventListener("change", updateEpisodeDropdown)
            episodeSelect.addEventListener("change", updateStreamPlayer)

            // Initial load of episodes for the first season
            if (seriesDetails.totalSeasons > 0) {
                await updateEpisodeDropdown()
            }

            document.querySelectorAll(".stream-button").forEach(button => {
                button.addEventListener("click", (event) => {
                    document.querySelectorAll(".stream-button").forEach(btn => btn.classList.remove("active"))
                    const clickedButton = event.target as HTMLElement
                    clickedButton.classList.add("active")
                    updateStreamPlayer()
                })
            })
        }
    }
}
