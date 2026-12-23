// Runs the bot's own getBestGuesses() away from the page, so the page stays responsive.
// The bot reads the board from the DOM, which a worker doesn't have. Each job carries a
// snapshot of what it would have read, and the functions that read it are replaced below.
let job;

self.window = self;
self.document = {
	getElementById: (id) => (id == "word-known-answer")? {value: "", style: {}}: null,
	getElementsByClassName: (name) => (name == "warmle-selector")? [{value: job.warmle_distance}]: [],
};

importScripts("../js/general.js", "../js/class.js", "../js/main.js");

guessesMadeSoFar = () => job.guesses_made;
getWord = (number) => job.rows[number].word;
getPolygonlePattern = () => job.polygonle_pattern;
Bot.prototype.getRowColor = (number) => job.rows[number].colors;
Bot.prototype.guessesAllowed = () => job.guesses_allowed;
// the page answers from these before it asks for a calculation
getFirstGuesses = () => [];
getFullBestTree = () => null;
getBestTree = () => job.best_tree;

self.onmessage = function(e) {
	job = e.data;

	if (bot?.type != job.bot_type) {
		bot = new Bot(job.bot_type);
		pairings = [];
	}
	word_length = job.word_length;
	difficulty = job.difficulty;
	answerlist = job.answerlist;
	guesslist = job.guesslist;
	prefer_skill = job.prefer_skill;
	polygonle_expert = job.polygonle_expert;
	spotle = job.spotle;
	common = job.common;
	guessable = job.guessable;
	seconds = {};
	if (job.time_limit) MAX_TIME = MIN_TIME = job.time_limit;

	const best_guesses = getBestGuesses(job.lists, job.guess_count, job.initial_guesses);
	// the page doesn't use the buckets, and they are large
	best_guesses.forEach((guess) => delete guess.differences);
	self.postMessage({id: job.id, best_guesses: best_guesses});
};
