// Loads precomputed trees and keeps the page in step with them.
// Trees arrive after the first render, so anything calculated before that has to be
// thrown away; otherwise it is served from memory until the page is reloaded.

const tree_requests = {};
let shown = null;
let refresh_timer;

// settings names the tree in the file. leave it out for starter files, which hold {settings: tree}
function loadTree(path, settings) {
	return tree_requests[path] ??= fetch(path)
		.then(response => response.ok? response.json(): {}) // most settings have no tree, so a 404 is expected
		.then(json => {
			const trees = settings? {[settings]: json}: json;
			for (const name in trees) {
				Object.assign(best_trees[name] ??= {}, trees[name]);
				for (const position in seconds) delete seconds[position][name];
			}
			clearTimeout(refresh_timer);
			refresh_timer = setTimeout(refreshShownPosition, 100);
		})
		.catch(() => { delete tree_requests[path]; }); // connection problem, try again next time
}

function currentPosition() {
	return makeGuessHash() + getSettingsHash();
}

// what the trees say about the board right now
function currentTreeResult() {
	const last_guess = guessesMadeSoFar() - 1;
	return JSON.stringify([getFullBestTree(), getBestTree(), getBestTree(last_guess, getWord(last_guess))]);
}

// called at the end of update()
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
