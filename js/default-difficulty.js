// Per-visitor default difficulty, kept in localStorage.

const DIFFICULTIES = ["easy", "hard", "ultra"];
let chosen_difficulty = "easy";

function getDefaultDifficulty() {
	const saved = localStorage.getItem("default_difficulty");
	return DIFFICULTIES.includes(saved)? saved: "easy";
}

// bots without a hard mode use ultra instead. the choice itself is remembered,
// so going back to a bot that has hard mode restores it
function applyDifficulty(name) {
	chosen_difficulty = name;
	const hard_mode = getHardMode();
	const available = (name == "hard")? hard_mode.id: name;
	document.getElementById(available).checked = true;
	setDifficulty(available);
}

ready(function() {
	const selector = document.getElementById("default-difficulty");
	selector.value = getDefaultDifficulty();
	selector.addEventListener("input", function() {
		localStorage.setItem("default_difficulty", selector.value);
		applyDifficulty(selector.value);
		update();
	});
});
