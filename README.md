# SeasonLens: TV Episode Guide

## Project summary

SeasonLens is an episode-guide web app for science-fiction and fantasy fans who want to plan a binge. Users search TVMaze for a show, select a result, browse episodes, filter one season, and view the selected season's episode count and total runtime.

## Run instructions

1. Open this folder in VS Code.
2. Run `npx serve .` in the terminal.
3. Open the local URL printed by the server.
4. Search for a show such as "The Expanse", "Doctor Who", or "Arcane".

No build step or API key is required.

## Public API use

- Search endpoint: `https://api.tvmaze.com/search/shows?q=<query>`
- Episode endpoint: `https://api.tvmaze.com/shows/<show-id>/episodes`

The app uses the search result's show ID to keep episode data tied to the selected show.

## Feature and UI decisions

- Season filtering processes episode data and updates the episode count, total runtime, average runtime, episode cards, and canvas chart.
- The canvas has a visible chart plus a text-equivalent summary for assistive technology.
- Semantic sections, labels, keyboard-operable buttons, visible focus styles, and responsive layouts support desktop and phone use.
- Loading, no-result, missing-data, and request-failure states are handled. Real and episode requests include retry actions.
- The "Test failure state" button demonstrates a recoverable, simulated episode request failure.

## Test checklist

- Search for a valid title and select a result.
- Confirm that show details and episode requests update after selection.
- Filter several seasons and confirm totals and chart highlighting change.
- Search for a clearly empty title such as `zzzz-no-show`.
- Click "Test failure state", then "Clear demo".
- Open browser DevTools > Network and inspect the search or episode request status and response.

## Credits

TV and episode data and images are provided by [TVmaze](https://www.tvmaze.com/) under its terms of use.
