// Excerpts from the pinned GitHub revisions. Display only, never executed.
(() => {
  const snippets = {
    "bot": [
      {
        "caption": "Check the /claim cooldown",
        "source": "blob/1079a7823ad1b50058b57ec20a572ee1247f06a1/InaBot/main.py#L68-L73",
        "code": "@bot.tree.command(name=\"claim\", description=\"Claim you a card every 6 hours\")\nasync def claim(interaction: discord.Interaction):\n    await interaction.response.defer()\n    user_id = str(interaction.user.id)\n\n    wait_for = await time_since_claim(user_id)"
      },
      {
        "caption": "Pick a player and request their details",
        "source": "blob/1079a7823ad1b50058b57ec20a572ee1247f06a1/InaBot/main.py#L90-L94",
        "code": "card_name = random.choice(list(players.values()))\n\nasync with session.get(f\"{API_URL}/players/{card_name}\") as detail_resp:\n    detail_data = await detail_resp.json()\n    card = detail_data[0]"
      },
      {
        "caption": "Save the card and build the Discord message",
        "source": "blob/1079a7823ad1b50058b57ec20a572ee1247f06a1/InaBot/main.py#L99-L106",
        "code": "await claim_card(user_id, str(card_id), card_name, card_image)\n\nembed = discord.Embed(\n    title=f\"New Player — {card_name}\",\n    description=\"Added to your collection\",\n    color=discord.Color.gold()\n)\nembed.set_image(url=card_image)"
      }
    ],
    "jet": [
      {
        "caption": "Find a queued or running GitHub Actions job",
        "source": "blob/d166e74006e3a2914f2cc50edd67185f6c0aba5a/src/main/kotlin/com/github/natalyjaya/jetflo/ci/GitHubActionsPoller.kt#L51-L56",
        "code": "if (runs.length() > 0) {\n    val latest = runs.getJSONObject(0)\n    val status = latest.getString(\"status\")\n    if (status == \"queued\" || status == \"in_progress\") {\n        return latest.getLong(\"id\")\n    }"
      },
      {
        "caption": "Check the status and conclusion",
        "source": "blob/d166e74006e3a2914f2cc50edd67185f6c0aba5a/src/main/kotlin/com/github/natalyjaya/jetflo/ci/GitHubActionsPoller.kt#L73-L75",
        "code": "val status     = json.getString(\"status\")\nval conclusion = json.optString(\"conclusion\")\nval runUrl     = json.optString(\"html_url\")"
      },
      {
        "caption": "Collect the failed steps",
        "source": "blob/d166e74006e3a2914f2cc50edd67185f6c0aba5a/src/main/kotlin/com/github/natalyjaya/jetflo/ci/GitHubActionsPoller.kt#L100-L100",
        "code": "val failedSteps = getFailedSteps(owner, repo, token, runId)"
      },
      {
        "caption": "Show the failure inside IntelliJ",
        "source": "blob/d166e74006e3a2914f2cc50edd67185f6c0aba5a/src/main/kotlin/com/github/natalyjaya/jetflo/ci/GitHubActionsPoller.kt#L119-L119",
        "code": "showFailureDialog(conclusion, runUrl, failedSteps)"
      }
    ],
    "translate": [
      {
        "caption": "Separate the code from its comment",
        "source": "blob/4b409963b70404bbf7c701b7c450595b7c3320c7/translator_uabthehack/main.py#L10-L12",
        "code": "content = token.split('#')\ncode = translate(content[0], traductor)\ncomment = content[1]"
      },
      {
        "caption": "Identify variables and split the line into tokens",
        "source": "blob/4b409963b70404bbf7c701b7c450595b7c3320c7/translator_uabthehack/main.py#L26-L29",
        "code": "variables = variable_seeker.find_variables(line)    # Aquí guardem les variables trobades\npattern = r'\\(|\\)|\\:|\\w+|\\s+|[^\\w\\s]'\nwords = re.findall(pattern,line)  # Fem un split i separem tots els caràcters\ntranslated = \"\""
      },
      {
        "caption": "Translate the comment and write the result",
        "source": "blob/4b409963b70404bbf7c701b7c450595b7c3320c7/translator_uabthehack/main.py#L13-L14",
        "code": "trns_comment = traductor.translate(comment)\noutput.write(f\"{code} # {trns_comment}\\n\")"
      }
    ],
    "voyage": [
      {
        "caption": "Record a vote in React state",
        "source": "blob/1f4ebf46c92645736e09b3d192e9c830c230e0f6/frontend/src/components/Container.js#L70-L72",
        "code": "function updateVoteSlide(value) {\n    setVoteSlide(value)\n}"
      }
    ]
  };
  const image = (file, caption, kind = 'Website capture') => ({ file, caption, kind });
  const tours = {
    api: [
      image('api-docs', 'Swagger UI · API overview and endpoint groups'),
      image('api-players', 'Players · Look up a player by nickname, name or ID')
    ],
    draft: [
      image('draft', 'FutDraft · Home screen', 'Django template preview'),
      image('draft2', 'How to play · Formation, draft and final team', 'Django template preview')
    ],
    bot: snippets.bot,
    stream: [
      image('stream-home', 'StreamSync · Landing page'),
      image('stream-catalog', 'Full catalog · Filter titles by platform or genre')
    ],
    jet: snippets.jet,
    voyage: [
      image('voyage', 'Travel preferences · Origin, dates, budget and interests', 'React layout preview'),
      ...snippets.voyage
    ],
    game: [
      image('game4', 'Operació: Gravitar · Main menu', 'itch.io screenshot'),
      image('game1', 'Gameplay · The ship and the asteroid belt', 'itch.io screenshot'),
      image('game2', 'Gameplay · Red fissures and incoming debris', 'itch.io screenshot'),
      image('game3', 'Gameplay · Mining on the surface', 'itch.io screenshot')
    ],
    translate: snippets.translate
  };

  const dialog = document.querySelector('#project');
  const stage = dialog.querySelector('#demoStage');
  const site = dialog.querySelector('#projectSite');
  const track = dialog.querySelector('#demoTrack');
  const [prev, play, next] = dialog.querySelectorAll('#demoActions button');
  let steps, current, timer;

  function display(index) {
    current = (index + steps.length) % steps.length;
    const step = steps[current];
    dialog.querySelector('#demoKind').textContent = step.kind || 'Source walkthrough';
    dialog.querySelector('#demoCount').textContent = (current + 1) + ' / ' + steps.length;
    Array.from(track.children).forEach((bar, i) => bar.classList.toggle('lit', i <= current));
    const caption = document.createElement('figcaption');
    caption.textContent = step.caption;
    const frame = document.createElement('div');
    frame.className = 'tour-frame';
    if (step.file) {
      const img = new Image();
      img.src = 'assets/projects/' + step.file + '.webp';
      img.alt = step.caption;
      const full = document.createElement('a');
      full.href = img.src;
      full.target = '_blank';
      full.rel = 'noopener';
      full.setAttribute('aria-label', 'Open full-size image: ' + step.caption);
      full.append(img);
      frame.append(full);
    } else {
      const pre = document.createElement('pre');
      pre.textContent = step.code;
      const source = document.createElement('a');
      source.href = dialog.querySelector('#projectCode').href + '/' + step.source;
      source.target = '_blank';
      source.rel = 'noopener';
      source.textContent = step.source.split('/').pop().replace('#', ' · ') + ' ↗';
      frame.append(source, pre);
    }
    stage.replaceChildren(frame, caption);
  }

  function pause() {
    clearInterval(timer);
    timer = null;
    play.textContent = 'Play';
    track.classList.remove('playing');
  }
  play.onclick = () => {
    if (timer) return pause();
    if (current === steps.length - 1) display(0);
    play.textContent = 'Pause';
    track.classList.add('playing');
    timer = setInterval(() => {
      display(current + 1);
      if (current === steps.length - 1) pause();
    }, 4200);
  };
  function stepBy(n) { pause(); display(current + n); }
  prev.onclick = () => stepBy(-1);
  next.onclick = () => stepBy(1);
  dialog.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') stepBy(-1);
    if (e.key === 'ArrowRight') stepBy(1);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  function show(work) {
    const { demo, site: url, label } = work.dataset;
    dialog.querySelector('h2').textContent = work.querySelector('h4').textContent;
    dialog.querySelector('#projectTech').textContent = work.querySelector('.work-tech').textContent;
    dialog.querySelector('#projectDescription').textContent = work.querySelector('p').textContent;
    dialog.querySelector('#projectCode').href = work.href;
    site.hidden = !url;
    if (url) {
      site.href = url;
      site.textContent = label || 'Visit website';
    } else site.removeAttribute('href');
    pause();
    steps = tours[demo];
    track.replaceChildren(...steps.map(() => document.createElement('i')));
    display(0);
    dialog.showModal();
    dialog.querySelector('article').scrollTop = 0;
    const cursor = document.querySelector('#cursor');
    if (cursor) dialog.append(cursor);
  }

  for (const work of document.querySelectorAll('.work[data-demo]')) {
    work.setAttribute('aria-haspopup', 'dialog');
    work.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(work);
    });
  }
  dialog.querySelector('header button').onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  dialog.onclose = () => {
    pause();
    const cursor = dialog.querySelector('#cursor');
    if (cursor) document.body.append(cursor);
  };
  window.addEventListener('hashchange', () => dialog.close());
})();
