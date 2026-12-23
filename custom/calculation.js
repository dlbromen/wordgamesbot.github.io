// Adds a calculation time setting and a spinner, and moves the calculation into a worker.
//
// update() stays as it is in js/main.js. When it needs a calculation that isn't ready,
// getBestGuesses() below stops it by throwing CalculationNeeded. The worker does the
// calculation, and then update() runs again and finds the result.
(function() {
	const TIME_OPTIONS = [1, 3, 5, 10, 20, 60];
	const DEFAULT_TIME = 5;
	const STORAGE_KEY = "calculation_time";
	const page_params = new URLSearchParams(Array.from(new URLSearchParams(window.location.search), ([key, value]) => [key.toLowerCase(), value]));
	// ?time= keeps its original meaning and wins over the setting
	const TIME_FROM_URL = Number(page_params.get("time")) > 0;

	class CalculationNeeded {
		constructor(key, lists, guess_count, initial_guesses) {
			Object.assign(this, {key, lists, guess_count, initial_guesses});
		}
	}

	const originalUpdate = update;
	const originalGetBestGuesses = getBestGuesses;

	let updating = false;
	let results = new Map();
	let running = null; // {id, key, board}
	let last_id = 0;
	let worker = null;
	let worker_works = !LOCAL_VERSION; // browsers block workers on file:// pages

	function getSavedTime() {
		const saved = Number(localStorage.getItem(STORAGE_KEY));
		return TIME_OPTIONS.includes(saved)? saved: DEFAULT_TIME;
	}

	function getTimeLimit() {
		return TIME_FROM_URL? null: getSavedTime()*1000;
	}

	function getBoard() {
		return makeGuessHash() + "|" + getSettingsHash();
	}

	/* CALCULATION */
	getBestGuesses = function(lists, guess_count = guessesMadeSoFar(), initial_guesses) {
		// the bot test plays its games in one go, so it can't wait for a worker
		if (!updating || botIsOn()) return originalGetBestGuesses(lists, guess_count, initial_guesses);

		if (initial_guesses === undefined) {
			const is_ready = guessesArePrecomputed(guess_count) || getFullBestTree(guess_count) || ((guess_count == 0) && getFirstGuesses().length);
			if (is_ready) return originalGetBestGuesses(lists, guess_count);
		}

		// a solve tree can finish loading during a calculation, and the result depends on it
		const best_tree = JSON.stringify(getBestTree(guess_count));
		const key = [makeGuessHash(guess_count), getSettingsHash(), initial_guesses?? "", best_tree].join("|");
		if (!results.has(key)) throw new CalculationNeeded(key, lists, guess_count, initial_guesses);

		const best_guesses = results.get(key);
		// same rule as the original: lists too large to test fully aren't remembered
		if ((initial_guesses === undefined) && (lists.answers.length <= MAX_CALCULATION_SIZE)) {
			setBestGuesses(best_guesses, guess_count);
		}
		return best_guesses;
	};

	update = function() {
		results.clear();
		runUpdate();
	};

	function runUpdate() {
		updating = true;
		try {
			originalUpdate();
			stopCalculation();
			showStatus("");
		} catch (needed) {
			if (!(needed instanceof CalculationNeeded)) {
				stopCalculation();
				showStatus("");
				throw needed;
			}
			startCalculation(needed);
		} finally {
			updating = false;
		}
	}

	function startCalculation(needed) {
		updateHeaders(getPotentialGuessesAndAnswers());
		addToSlides("", []);
		const time = getSavedTime();
		showStatus(TIME_FROM_URL? "Calculating…": "Calculating for up to " + time + " second" + pluralOrSingle(time, "", "s") + "…", true);

		if (running?.key == needed.key) return;
		stopCalculation();
		running = {id: ++last_id, key: needed.key, board: getBoard()};

		if (worker_works) {
			try {
				worker ??= createWorker();
				worker.postMessage(createJob(needed));
				return;
			} catch (error) {
				giveUpOnWorker(error);
			}
		}
		calculateOnPage(needed);
	}

	// everything the calculation would otherwise read from the page
	function createJob(needed) {
		const guesses_made = guessesMadeSoFar();
		const row_count = Math.ceil(document.getElementsByClassName("row").length/bot.getCount());
		const rows = [];
		for (let i = 0; i < row_count; i++) {
			rows.push({word: getWord(i), colors: bot.getRowColor(i)});
		}

		return {
			id: running.id,
			lists: needed.lists,
			guess_count: needed.guess_count,
			initial_guesses: needed.initial_guesses,
			time_limit: getTimeLimit(),
			best_tree: getBestTree(needed.guess_count),
			bot_type: bot.type,
			guesses_allowed: bot.guessesAllowed(),
			guesses_made: guesses_made,
			rows: rows,
			warmle_distance: document.getElementById("warmle-selector")?.value,
			polygonle_pattern: bot.isFor(POLYGONLE)? getPolygonlePattern(): "",
			polygonle_expert, word_length, difficulty, answerlist, guesslist, prefer_skill, spotle, common, guessable,
		};
	}

	function createWorker() {
		// the worker reads the same URL options as the page (check, debug, no_tree...)
		const new_worker = new Worker("custom/calculation-worker.js" + window.location.search);
		new_worker.onmessage = (e) => finishCalculation(e.data.id, e.data.best_guesses);
		new_worker.onerror = (e) => {
			if (new_worker !== worker) return;
			giveUpOnWorker(e.message);
			running = null;
			runUpdate();
		};
		return new_worker;
	}

	function giveUpOnWorker(reason) {
		console.warn("calculating on the page, because the worker failed:", reason);
		worker?.terminate();
		worker = null;
		worker_works = false;
	}

	// the page freezes meanwhile, so let it draw the status first
	function calculateOnPage(needed) {
		const id = running.id;
		setTimeout(() => {
			if (running?.id != id) return;
			if (getBoard() != running.board) return finishCalculation(id);
			const old_times = [MAX_TIME, MIN_TIME];
			try {
				const time_limit = getTimeLimit();
				if (time_limit) MAX_TIME = MIN_TIME = time_limit;
				finishCalculation(id, originalGetBestGuesses(needed.lists, needed.guess_count, needed.initial_guesses));
			} finally {
				[MAX_TIME, MIN_TIME] = old_times;
			}
		}, 50);
	}

	function finishCalculation(id, best_guesses) {
		if (running?.id != id) return;
		const {key, board} = running;
		running = null;
		// tiles or guesses can change while the bot is calculating
		if (getBoard() != board) {
			showStatus("The board changed. Press \"calculate next guess\" for new suggestions.");
			return;
		}
		results.set(key, best_guesses);
		runUpdate();
	}

	function stopCalculation() {
		if (!running) return;
		running = null;
		// a worker can't be interrupted, only replaced
		worker?.terminate();
		worker = null;
	}

	/* PAGE */
	function showStatus(text, busy = false) {
		let status = document.getElementById("calculation-status");
		if (!status) {
			status = createElement("div", "", "", "calculation-status");
			status.setAttribute("role", "status");
			document.getElementsByClassName("mini-title")[0].after(status);
		}
		status.hidden = !text;
		status.classList.toggle("busy", busy);
		status.textContent = text;
	}

	ready(function() {
		const options = TIME_OPTIONS.map((time) => `<option value="${time}">${time}</option>`).join("");
		const setting = createElement("div", `
			<p>
				Calculate for up to
				<select name="calculation-time" id="calculation-time">${options}</select>
				seconds.
			</p>
			<p class="description">With more time I can test more words before I suggest a guess.${TIME_FROM_URL? " The time in the page address is used instead right now.": ""}</p>`, "", "calculation-time-setting");
		document.getElementById("prefer_luck_checkbox").parentElement.append(setting);

		const select = document.getElementById("calculation-time");
		select.value = getSavedTime();
		select.disabled = TIME_FROM_URL;
		select.addEventListener("input", function() {
			localStorage.setItem(STORAGE_KEY, select.value);
			seconds = {}; // remembered results used the old time
			stopCalculation();
			update();
		});
	});
})();
