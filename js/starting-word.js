// Lets visitors save the word they like to start with. "My settings" offers it on an empty board.
// Rangsk mode has its own first word, so it neither shows nor changes this one.
// A word is saved for each word length, because the length can differ between games.

function startingWordKey() {
	return "starting_word" + word_length;
}

function getStartingWord() {
	const word = localStorage.getItem(startingWordKey());
	return isKnownWord(word)? word: null;
}

// checks against every word the game accepts, not only the chosen guess list
function isKnownWord(word) {
	return (word?.length == word_length) && ((word_length == 5)? official_words: big_list).includes(word);
}

// called at the start of every update()
function updateStartingWord() {
	const word = getStartingWord();
	if (word && !rangsk_mode && USE_TREES && bot.isFor(WORDLE) && (word_length == 5)) loadStarter(word);
	showStartingWord();
	showStartingWordSetting();
}

// also called when a guess is added to the board
function showStartingWord() {
	const line = document.getElementById("starting-word");
	const word = getStartingWord();
	// a Polygonle guess has to match the shapes of the day, so one word can't suit every puzzle
	const can_play = word && !rangsk_mode && !bot.isFor(POLYGONLE) && !botIsOn() && (guessesMadeSoFar() == 0);
	line.style.display = can_play? "": "none";
	if (can_play) line.replaceChildren("Your starting word: ", createElement("span", word, "click likely_suggestion"));
}

function showStartingWordSetting() {
	const input = document.getElementById("starting-word-setting");
	if (input.maxLength != word_length) {
		input.maxLength = word_length;
		showStartingWordMessage("");
	}
	// leave the field alone while someone is typing in it
	if (document.activeElement != input) input.value = getStartingWord()?? "";
	document.getElementById("starting-word-length").textContent = word_length;
}

function showStartingWordMessage(text) {
	document.getElementById("starting-word-message").textContent = text;
}

ready(function() {
	const input = document.getElementById("starting-word-setting");
	setInputAttributes(input, "no starting word");

	input.addEventListener("input", function() {
		const word = input.value.toUpperCase();
		if (isKnownWord(word)) {
			localStorage.setItem(startingWordKey(), word);
			showStartingWordMessage(word + " is saved.");
			updateStartingWord();
		} else {
			showStartingWordMessage((word.length == word_length)? "I don't know the word " + word + ", so it isn't saved.": "");
		}
	});

	// an empty field counts only when it is left, so retyping a word doesn't lose the saved one
	input.addEventListener("change", function() {
		const word = input.value.toUpperCase();
		const saved = getStartingWord()?? "";
		if (word == saved) return;
		if (word == "") {
			localStorage.removeItem(startingWordKey());
			showStartingWordMessage("Your starting word is removed.");
			updateStartingWord();
		} else {
			input.value = saved;
			showStartingWordMessage(word + " isn't a " + word_length + "-letter word I know" + (saved? ", so I kept " + saved: ", so it isn't saved") + ".");
		}
	});
});
