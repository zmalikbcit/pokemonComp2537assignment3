// ============================================================
//  POKEMON MEMORY GAME — index.js
// ============================================================

// ---------- Game State ----------
let firstCard   = undefined;
let secondCard  = undefined;
let lockBoard   = false;
let clicks      = 0;
let pairsMatched = 0;
let totalPairs  = 0;
let gameTimer   = null;
let timeRemaining = 0;
let gameStarted = false;
let powerUpUsed = false;

// ---------- Difficulty Settings ----------
const DIFFICULTY = {
  easy:   { pairs: 3,  time: 60  },
  medium: { pairs: 6,  time: 90  },
  hard:   { pairs: 10, time: 120 }
};

let currentDifficulty = 'easy';

// ---------- Fetch Pokémon from PokeAPI ----------
async function fetchRandomPokemon(count) {
  // Get full list (limit to first 1025 which all have official artwork)
  const res  = await fetch('https://pokeapi.co/api/v2/pokemon?limit=1025');
  const data = await res.json();
  const all  = data.results;

  // Shuffle the full list and pick `count` unique Pokémon
  const shuffled = [...all].sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, count);

  // Fetch detail for each to get official artwork
  const pokemonData = await Promise.all(
    selected.map(async (p) => {
      const detailRes = await fetch(p.url);
      const detail    = await detailRes.json();
      return {
        name: detail.name,
        img:  detail.sprites.other['official-artwork'].front_default
      };
    })
  );

  return pokemonData;
}

// ---------- Start Game ----------
async function startGame() {
  // Clear any existing overlay
  $('#message_overlay').remove();

  // Reset all state
  clearInterval(gameTimer);
  clicks        = 0;
  pairsMatched  = 0;
  firstCard     = undefined;
  secondCard    = undefined;
  lockBoard     = false;
  powerUpUsed   = false;
  gameStarted   = false;

  const { pairs, time } = DIFFICULTY[currentDifficulty];
  totalPairs    = pairs;
  timeRemaining = time;

  updateStatus();

  // Show loading spinner
  $('#game_grid').html(
    '<div id="loading_msg">' +
      '<div class="pokeball_loader"></div>' +
      '<p>Loading Pokémon...</p>' +
    '</div>'
  );

  // Disable controls while loading
  setControlsDisabled(true);

  try {
    const pokemon = await fetchRandomPokemon(pairs);

    // Create pairs and shuffle
    const cards = [...pokemon, ...pokemon].sort(() => Math.random() - 0.5);

    // Build the grid
    const grid = $('#game_grid');
    grid.html('');

    cards.forEach((p) => {
      const card = $(
        '<div class="card" data-name="' + p.name + '">' +
          '<img class="front_face" src="' + p.img + '" alt="' + p.name + '">' +
          '<img class="back_face" src="back.webp" alt="card back">' +
        '</div>'
      );
      grid.append(card);
    });

    // Attach click handlers
    $('.card').on('click', handleCardClick);

    gameStarted = true;
    setControlsDisabled(false);
    $('#power_up_btn').prop('disabled', false).text('⚡ Peek (1x)');

    // Start the countdown timer
    startTimer();
    updateStatus();

  } catch (err) {
    $('#game_grid').html('<div id="loading_msg"><p>⚠️ Failed to load Pokémon. Check your connection and try again.</p></div>');
    setControlsDisabled(false);
    console.error('Failed to fetch Pokémon:', err);
  }
}

// ---------- Card Click Handler ----------
function handleCardClick() {
  // Edge case: board is locked (two cards are flipped / animating)
  if (lockBoard) return;

  // Edge case: card is already flipped (same card clicked twice)
  if ($(this).hasClass('flip')) return;

  // Edge case: card is already matched
  if ($(this).hasClass('matched')) return;

  // Flip this card
  $(this).addClass('flip');
  clicks++;
  updateStatus();

  if (!firstCard) {
    // First card of the pair
    firstCard = $(this);
  } else {
    // Second card of the pair
    secondCard = $(this);
    lockBoard  = true;

    if (firstCard.data('name') === secondCard.data('name')) {
      // ✅ Match found
      firstCard.addClass('matched').off('click');
      secondCard.addClass('matched').off('click');
      pairsMatched++;
      updateStatus();

      // Reset for next pair
      firstCard  = undefined;
      secondCard = undefined;
      lockBoard  = false;

      // Check win condition
      if (pairsMatched === totalPairs) {
        endGame(true);
      }

    } else {
      // ❌ No match — flip both cards back after a delay
      const f = firstCard;
      const s = secondCard;
      firstCard  = undefined;
      secondCard = undefined;

      setTimeout(() => {
        f.removeClass('flip');
        s.removeClass('flip');
        lockBoard = false;
      }, 1000);
    }
  }
}

// ---------- Timer ----------
function startTimer() {
  clearInterval(gameTimer);
  $('#timer').removeClass('warning');

  gameTimer = setInterval(() => {
    timeRemaining--;
    updateStatus();

    // Visual warning when time is low
    if (timeRemaining <= 10) {
      $('#timer').addClass('warning');
    }

    if (timeRemaining <= 0) {
      clearInterval(gameTimer);
      endGame(false);
    }
  }, 1000);
}

// ---------- End Game ----------
function endGame(won) {
  clearInterval(gameTimer);
  gameStarted = false;
  lockBoard   = true;

  // Prevent all card clicks
  $('.card').off('click');

  if (won) {
    showMessage(
      true,
      '🎉',
      'You Win!',
      'You matched all ' + totalPairs + ' Pokémon pairs in ' + clicks + ' clicks!'
    );
  } else {
    showMessage(
      false,
      '😢',
      'Game Over!',
      'Time ran out! You matched ' + pairsMatched + ' of ' + totalPairs + ' pairs.'
    );
  }
}

// ---------- Win / Lose Overlay ----------
function showMessage(won, emoji, title, subtitle) {
  const type    = won ? 'win' : 'lose';
  const overlay = $(
    '<div id="message_overlay" class="' + type + '">' +
      '<div id="message_box">' +
        '<span id="message_emoji">' + emoji + '</span>' +
        '<h2 id="message_title">' + title + '</h2>' +
        '<p id="message_sub">' + subtitle + '</p>' +
        '<button id="play_again_btn">Play Again</button>' +
      '</div>' +
    '</div>'
  );
  $('body').append(overlay);

  $('#play_again_btn').on('click', () => {
    overlay.remove();
    startGame();
  });
}

// ---------- Reset Game ----------
function resetGame() {
  clearInterval(gameTimer);
  $('#message_overlay').remove();

  clicks        = 0;
  pairsMatched  = 0;
  firstCard     = undefined;
  secondCard    = undefined;
  lockBoard     = false;
  gameStarted   = false;
  powerUpUsed   = false;

  const { pairs, time } = DIFFICULTY[currentDifficulty];
  totalPairs    = pairs;
  timeRemaining = time;

  $('#game_grid').html(
    '<div id="start_prompt">' +
      '<p>Press <strong>Start</strong> to begin!</p>' +
      '<p class="prompt_sub">Choose a difficulty and click Start to load your Pokémon.</p>' +
    '</div>'
  );

  $('#power_up_btn').prop('disabled', true).text('⚡ Peek (1x)');
  $('#timer').removeClass('warning');
  updateStatus();
}

// ---------- Power-Up: Peek ----------
function usePowerUp() {
  if (powerUpUsed || !gameStarted || lockBoard) return;

  powerUpUsed = true;
  lockBoard   = true;
  $('#power_up_btn').prop('disabled', true).text('⚡ Used');

  // Temporarily reveal all unmatched, currently-hidden cards
  const toReveal = $('.card:not(.matched):not(.flip)');
  toReveal.addClass('flip peek-reveal');

  setTimeout(() => {
    // Flip back only the ones we revealed (not firstCard which should stay flipped)
    toReveal.each(function () {
      if (firstCard && $(this).is(firstCard)) return; // keep first card flipped
      $(this).removeClass('flip peek-reveal');
    });

    // Only unlock board if we are still waiting for a first card click
    if (!firstCard) {
      lockBoard = false;
    } else {
      // firstCard is waiting — board is unlocked so player can pick second card
      lockBoard = false;
    }
  }, 3000);
}

// ---------- Update Status Bar ----------
function updateStatus() {
  $('#clicks').text(clicks);
  $('#pairs_matched').text(pairsMatched);
  $('#pairs_left').text(totalPairs - pairsMatched);
  $('#total_pairs').text(totalPairs);
  $('#timer').text(gameStarted || timeRemaining > 0 ? timeRemaining : '--');
}

// ---------- Helper: disable controls during load ----------
function setControlsDisabled(disabled) {
  $('#start_btn').prop('disabled', disabled);
  $('#reset_btn').prop('disabled', disabled);
  $('input[name="difficulty"]').prop('disabled', disabled);
  if (disabled) {
    $('#power_up_btn').prop('disabled', true);
  }
}

// ---------- Document Ready ----------
$(document).ready(function () {

  // Initialise status display
  const { pairs, time } = DIFFICULTY[currentDifficulty];
  totalPairs    = pairs;
  timeRemaining = time;
  updateStatus();

  // Difficulty radio buttons
  $('input[name="difficulty"]').on('change', function () {
    currentDifficulty = $(this).val();
    // Update the time display if game is not running
    if (!gameStarted) {
      timeRemaining = DIFFICULTY[currentDifficulty].time;
      totalPairs    = DIFFICULTY[currentDifficulty].pairs;
      updateStatus();
    }
  });

  // Start button
  $('#start_btn').on('click', startGame);

  // Reset button
  $('#reset_btn').on('click', resetGame);

  // Theme toggle
  $('#theme_toggle').on('change', function () {
    if ($(this).is(':checked')) {
      $('body').removeClass('light').addClass('dark');
    } else {
      $('body').removeClass('dark').addClass('light');
    }
  });

  // Power-up button
  $('#power_up_btn').on('click', usePowerUp);
});
