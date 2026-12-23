// Reloads a tab that was left open since an earlier day, so that it starts with
// an empty board, no known answer and the latest word lists and starters.

const IDLE_BEFORE_RELOAD = 60*60*1000; // don't interrupt a game that runs past midnight
let last_active = Date.now();

function isLeftFromEarlierDay() {
	return (new Date(last_active).toDateString() != new Date().toDateString())
		&& (Date.now() - last_active > IDLE_BEFORE_RELOAD);
}

function reloadIfNewDay() {
	if (document.visibilityState != "visible" || !navigator.onLine || botIsOn()) return;
	if (isLeftFromEarlierDay()) window.location.reload();
}

function noteActivity() {
	reloadIfNewDay();
	last_active = Date.now();
}

for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, noteActivity, true);
document.addEventListener("visibilitychange", reloadIfNewDay);
window.addEventListener("pageshow", reloadIfNewDay);
setInterval(reloadIfNewDay, 60*1000);
