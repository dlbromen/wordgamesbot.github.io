// Loads precomputed trees and keeps the page in step with them.
// Trees arrive after the first render, so anything calculated before that has to be
// thrown away; otherwise it is served from memory until the page is reloaded.

const tree_requests = {};
let shown = null;
let refresh_timer;

// getJSON() in main.js uses this. a file that failed to load is requested again next time
function loadJSON(path) {
	return tree_requests[path] ??= fetch(path)
		.then(response => response.json())
		.then(json => {
			// runs after the caller has added the tree to best_trees
			clearTimeout(refresh_timer);
			refresh_timer = setTimeout(useNewTrees, 100);
			return json;
		})
		.catch(error => {
			delete tree_requests[path];
			throw error;
		});
}

function useNewTrees() {
	seconds = {};
	refreshShownPosition();
}

function currentPosition() {
	return makeGuessHash() + getSettingsHash();
}

// what the trees say about the board right now
function currentTreeResult() {
	const last_guess = guessesMadeSoFar() - 1;
	return JSON.stringify([getFullBestTree(), getBestTree(), getBestTree(last_guess, getWord(last_guess))]);
}

// called by update() before it calculates anything
function rememberShownPosition() {
	const has_trees = bot.isFor(WORDLE) && (guessesMadeSoFar() > 0);
	shown = has_trees? {position: currentPosition(), result: currentTreeResult()}: null;
}

// recalculates only if a new tree changes the answer, and only if the board is still the one
// that was calculated, so a guess that is being colored in is left alone
function refreshShownPosition() {
	if (!shown || botIsOn() || !bot.isFor(WORDLE) || (guessesMadeSoFar() == 0)) return;
	if ((shown.position == currentPosition()) && (shown.result != currentTreeResult())) update();
}
