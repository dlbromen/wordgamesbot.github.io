// Rangsk mode: follows the Rangsk channel, which opens with a different word every day.
// It is separate from the visitor's own setup. While it is on, every saved setting is read and
// written under its own "rangsk." key, so turning it off brings the visitor's settings back.

// The words are published in the upstream repository, sometimes only hours before (or after) the puzzle
// changes, so they are read from there first. The copy deployed with this site is the fallback.
const STARTERS_SOURCES = [
	"https://raw.githubusercontent.com/WordGamesBot/wordgamesbot.github.io/main/WordLists/NYT/Trees/Starters/",
	"WordLists/NYT/Trees/Starters/",
];
const STARTERS_TIMEOUT = 5000;

const DEFAULT_PREFERENCES = {
	bot_type: "Wordle",
	answerlist: "wordlebot_answers",
	guesslist: "guesslist_wordle_guesses",
	prefer_luck: "false",
	use_all_acceptable_checkbox: "true",
};
// the lists that the published starter trees are calculated for
const RANGSK_PREFERENCES = {
	...DEFAULT_PREFERENCES,
	guesslist: "guesslist_wordlebot_guesses",
};

// "?rangsk" in the address turns the mode on for that visit only
let rangsk_mode = URLParams.has("rangsk") || (localStorage.getItem("rangsk_mode") == "true");
let rangsk_today = {date: null, word: null, loading: false};
let requested_starters = new Set();

const preferences = {
	getItem(key) {
		return localStorage.getItem(this.keyFor(key)) ?? (rangsk_mode? RANGSK_PREFERENCES: DEFAULT_PREFERENCES)[key] ?? null;
	},
	setItem(key, value) {
		localStorage.setItem(this.keyFor(key), value);
	},
	keyFor(key) {
		return rangsk_mode? "rangsk." + key: key;
	},
};

async function getStarterFile(name) {
	for (const source of STARTERS_SOURCES) {
		try {
			const response = await fetch(source + name + ".json", {signal: AbortSignal.timeout(STARTERS_TIMEOUT)});
			if (response.ok) return await response.json();
		} catch (error) {
			console.warn("could not load " + source + name + ".json", error);
		}
	}
	return null;
}

// the puzzle changes at local midnight, so this is the visitor's date and not the UTC one
function getLocalDate() {
	const now = new Date();
	return [now.getFullYear(), now.getMonth()+1, now.getDate()].map(n => String(n).padStart(2, "0")).join("-");
}

// called at the start of every update()
function updateRangsk() {
	if (rangsk_mode) {
		loadRangskWord();
		if (bot.isFor(WORDLE) && (guessesMadeSoFar() > 0)) loadStarter(getWord(0));
	}
	showRangskWord();
}

async function loadRangskWord() {
	const date = getLocalDate();
	if (rangsk_today.date == date) return;

	const today = rangsk_today = {date: date, word: null, loading: true};
	const word = await getStarterFile("Rangsk/" + date);
	today.loading = false;
	if (/^[A-Z]{5}$/.test(word)) today.word = word;
	if (today !== rangsk_today) return;

	showRangskWord();
	if (rangsk_mode && today.word) loadStarter(today.word);
}

// adds the calculated solve paths for one first guess, and shows them if that guess is on the board
async function loadStarter(word) {
	if (requested_starters.has(word)) return;
	requested_starters.add(word);

	const starter = await getStarterFile(word);
	if (!starter) return;

	for (const settings of Object.keys(starter)) Object.assign(best_trees[settings] ??= {}, starter[settings]);
	seconds = {};
	if ((guessesMadeSoFar() > 0) && (getWord(0) == word)) update();
}

function showRangskWord() {
	const line = document.getElementById("rangsk-word");
	line.style.display = rangsk_mode? "": "none";
	if (!rangsk_mode) return;

	if (rangsk_today.word) {
		const can_play = bot.isFor(WORDLE) && (guessesMadeSoFar() == 0);
		const word = createElement("span", rangsk_today.word, can_play? "click likely_suggestion": "");
		line.replaceChildren("Rangsk's first word today: ", word);
	} else {
		line.replaceChildren(rangsk_today.loading? "Getting Rangsk's word for today...": "Rangsk's word for today isn't published yet.");
	}
}

function setRangskMode(is_on) {
	if (is_on == rangsk_mode) return;

	const old_bot = bot;
	const old_length = word_length;

	rangsk_mode = is_on;
	localStorage.setItem("rangsk_mode", is_on);
	seconds = {};
	if (!rangsk_today.word) rangsk_today.date = null;

	word_length = 5;
	getPreferences();
	applyDifficulty(chosen_difficulty);
	if ((bot.type == old_bot.type) && (word_length == old_length)) {
		// same game, so the guesses on the board and the known answer stay
		bot.setAnswers(old_bot.answers);
		createWordLengthSelector();
		createAnswerSuggestions();
		setWordbank();
		update();
	} else {
		resetPage();
		createPage();
		resetAnswers();
	}
}

ready(function() {
	document.getElementById(rangsk_mode? "rangsk-on": "rangsk-off").checked = true;

	for (const input of document.getElementsByClassName("rangsk-switcher")) {
		input.addEventListener("input", function(e) {
			setRangskMode(e.target.id == "rangsk-on");
		});
	}

	// a tab left open overnight, or opened before the word was published, picks it up when it is shown again
	document.addEventListener("visibilitychange", function() {
		if (document.hidden || !rangsk_mode) return;
		if (!rangsk_today.word && !rangsk_today.loading) rangsk_today.date = null;
		loadRangskWord();
		showRangskWord();
	});
});
