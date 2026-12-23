# Card creation guide

Instructions for an LLM (or a person) writing cards for the **Eltern Simulator**. Everything needed to write a valid, balanced, funny card is on this page.

**Your task:** write cards that make a parent laugh, wince, and hesitate. Each card is one everyday moment with two defensible answers. If the right answer is obvious, the card has failed.

## Workflow

1. List what exists, so you don't repeat a situation: `npm run cards -- eltern_simulator --list`
2. Brainstorm at least twice as many situations as you need. Drop the generic ones.
3. For each card, write the dilemma first, then the texts, then the effects.
4. Save it as `games/eltern_simulator/cards/<id>.yaml` and add `- "cards/<id>.yaml"` under `load.cards` in `game.yaml`. Files are not discovered automatically. Stories go in `stories/` and under `load.stories`.
5. Review: `npm run cards -- eltern_simulator <id> <id>`. Fix every warning, or be able to say why it is wrong.
6. Run `npm test`. After adding five or more cards, also run `npm run simulate` and compare with [Balance targets](#balance-targets).

Without access to the repository, return each card as its own YAML block, headed by its file path, followed by the lines to add to `game.yaml`.

## Card format

```yaml
id: elternabend_wahl
image: kindergarten-teacher.webp
title: "Wer wird Elternvertreter?"
description: "Elternabend, 21:40 Uhr. Frau Weber fragt zum vierten Mal, wer das Amt übernimmt. Alle studieren den Fußboden. Dann sieht sie Sie an."
left:
  label: "Na gut, ich mach's"
  effects:
    - eltern_nerven: -8
    - kinder_glueck: +7
right:
  label: "Dringend aufs Klo müssen"
  effects:
    - eltern_nerven: +5
    - kinder_glueck: -6
```

| Field | Rule |
|---|---|
| `id` | Unique, `lower_snake_case`, no umlauts, names the situation. Same as the file name |
| `image` | A file from [Images](#images), name only |
| `title` | 8-36 characters. A headline, not a summary |
| `description` | 80-170 characters, 2-4 short sentences. Must end where a decision is needed |
| `label` | 8-40 characters, no word over 16 characters (buttons are narrow on phones) |
| `effects` | A **list**, one power per line, whole numbers, 2-4 powers per side. `+5` raises a power, `-5` lowers it |

Wrap texts in double quotes and use single quotes for speech inside them. The keys are `left`, `right` and `label`; `left_choice` or `text` will be rejected.

## Powers

All run from 0 to 100 and start at 50. **Reaching either end ends the game**, so a gain is also a risk.

| Power | Rises when | Falls when | Usual gain | Usual loss |
|---|---|---|---|---|
| `geld` | saving, selling, gifts, working | shopping, outings, missed work | +3 to +10 | -3 to -13 |
| `kinder_glueck` | wishes granted, time together, freedom | rules, disappointment, embarrassment | +3 to +10 | -3 to -10 |
| `eltern_nerven` | rest, help, giving in, humour | arguments, time pressure, organising | +3 to +8 | -3 to -13 |
| `kinder_gesundheit` | sleep, exercise, good food, safety, feeling secure | risk, screens, sugar, lack of sleep | +3 to +8 | -3 to -10 |

The engine adds three things on top. Don't account for them in your numbers:

- Every 7 cards a week passes: money and nerves recover, happiness and health wear off.
- Effects grow by 15% every 10 cards.
- The fuller a bar, the less a gain adds. The emptier, the less a loss takes.

**What the deck needs most:** choices that cost `kinder_gesundheit`, choices that earn `geld`, and choices that cost `kinder_glueck`. These are rare today. Choices that raise happiness at the expense of nerves are plentiful.

Rules for effects:

- **Both sides cost something and give something.** Neither side may be at least as good for every power.
- Each side moves 8-30 points in total, counting gains and losses as positive. No single effect exceeds 18. If this conflicts with the usual ranges above, the total wins.
- Effects must follow from the text. A player should be able to guess the direction of each one.
- Use the top of a range only for real consequences. Everyday friction sits at the low end.
- Don't add a power just to fill the list. Two well-chosen effects beat four vague ones.
- A pure lucky break, where a side has no cost, is allowed for at most one card in ten.

## What makes a card good

**A real dilemma.** Set two things parents truly want against each other: peace now or consistency later, honesty or politeness, money or time, safety or independence. "Do the right thing" against "be lazy" is not a dilemma unless lazy is tempting and has a point.

**One specific detail.** The time on the clock, the exact quote, the wrong shoe, the fourth reminder. Specific is funny; general is a brochure.

**Dry humour.** Describe chaos calmly. The joke comes from recognition, not from exclamation marks, and never at the expense of the child.

**Labels that sound like a person.** They are what the parent does or says, not a category. Both should be tempting.

| Weak | Better | Why |
|---|---|---|
| "Ihr Kind will nicht essen. Was tun Sie?" | "Gestern waren Nudeln das Lieblingsessen. Heute sind sie 'eklig, weil sie sich berühren'." | A moment instead of a topic; the question is implied |
| "Konsequent bleiben" | "Es gibt, was es gibt" | Something a parent really says |
| "Dem Kind vernünftig alles erklären" / "Das Kind anschreien" | "Trocken essen lassen" / "Neue Portion, einzeln sortiert" | No villain option; both are defensible |
| "Die Situation eskaliert völlig!!!" | "Aus dem Kinderzimmer kommt seit vier Minuten kein Geräusch." | Understatement carries more tension |

**Variety across a batch.** Each card needs its own pair of powers at stake. If more than a third of your cards trade nerves against happiness, change the situations, not just the numbers.

### Common mistakes

- **Unclear speaker.** A label is always what the *parent* does or says. "Der ist nichts für mich" could be the child; "Oma die Wahrheit sagen" cannot.
- **Effort against laziness.** "Haare waschen, Hemd wechseln" / "Wird schon gehen" only works if the second option has a real advantage, such as catching the bus.
- **Drifting into sadness.** A child who goes hungry or is ashamed is a problem, not a comedy. Keep the stakes at the size of a lunchbox.
- **Closing with a question to the player.** "Was tun Sie?" and "Kennen Sie die Familie?" are unnecessary. End on the moment that forces the decision.
- **Two decisions in one card.** Both labels must answer the same situation.

## Voice and world

- German, addressing the player as **Sie**. Only the ending texts in `game.yaml` use *du*.
- Present tense, short sentences, spoken language. No bureaucratic nouns, no pedagogical jargon, no moral.
- The child is **"Ihr Kind"**, about 8 years old and at primary school. Don't name the child or fix its gender. Other people may have names: Frau Weber, Herr Schneider, Lea from class.
- The player can be any parent. Avoid "Mama" and "Papa" in quotes, and don't assume a partner, a house or a car.
- Germany today: Elternabend, Brotdose, Pfand, Freibad, Klassenchat, Bundesjugendspiele, Laternenumzug.
- Cards come up in random order. Never refer to earlier cards, a fixed season or "wie letzte Woche". If one card needs another, write a [story](#stories).
- Family-friendly: no abuse, violence, serious illness, addiction or stereotypes. Trouble is allowed; tragedy is not.
- Use real umlauts and ß. Write amounts as `12€` and times as `18:30 Uhr`.

## Topics

Already in the deck, so only with a truly new angle:

- **Home:** bedtime, one more episode, age ratings, computer time, tidying the room, refusing chores, cleaning day, sibling fights, pocket money, wanting a phone, wanting a hamster or a snake
- **School and Kita:** bad report, forgotten presentation, maths homework, walking to school alone, school fair, Kita fair, early closing, norovirus, biting, fever at pickup
- **Out and about:** swimming pool, playground in the rain, bullies at the playground, lost in a shop, cycling without a helmet, bike fall, sports club party, holiday choice, flea market, visiting Oma, dentist, guitar lessons
- **Supermarket:** begging for sweets, crisps, pudding, cake, tuna, a cuddly toy or a surprise egg; tantrum at the till; pyjamas; scratch card; forgotten milk
- **Birthdays:** planning, venue, expensive present, invitation, costume, stomach ache before the party, cake for the group, clash with work
- **Teenager:** bullying, internet use, late party

Good ground with room left: Brotdose, Elternabend, Klassenchat etiquette, lost property, Wackelzahn and Zahnfee, lice, swimming badge, sleepovers, awkward questions in public, swear words, white lies, school photos, handmade presents, travel sickness, siblings, grandparents' rules, Bundesjugendspiele, collecting stones, outgrown favourite clothes, the last bus, a day off with nothing planned.

## Images

Choose by who or what drives the scene. Don't invent file names.

| File | Shows | File | Shows |
|---|---|---|---|
| `kid.webp` | the child, cheeky | `kindergarten-teacher.webp` | exhausted teacher or carer |
| `boss.webp` | smug boss | `chat-group.webp` | parents' group chat as a monster |
| `geld.svg` | envelope with money | `geschenk.svg` | wrapped present |
| `ballons.svg` | balloons with invitation | `kuchen.svg` | cake |
| `einkauf.svg` | shopping bag | `flohmarkt.svg` | box of old toys |
| `putzen.svg` | bucket and mop | `fahrrad.svg` | bicycle and helmet |
| `verein.svg` | football and bunting | `urlaub.svg` | tent and sun |
| `krank.svg` | thermometer and pill | `zahn.svg` | tooth |
| `schlange.svg` | snake | `placeholder.svg` | question mark, last resort |

## More examples

Safety against independence, no villain:

```yaml
id: baum_zu_hoch
image: kid.webp
title: "Ganz schön weit oben"
description: "Ihr Kind sitzt im Kirschbaum, höher als je zuvor. 'Guck mal, ohne Festhalten!' Unten hält die Nachbarin hörbar die Luft an."
left:
  label: "Ruhig bleiben und lächeln"
  effects:
    - kinder_glueck: +7
    - eltern_nerven: -6
    - kinder_gesundheit: -8
right:
  label: "Sofort runterkommen, bitte!"
  effects:
    - kinder_glueck: -8
    - eltern_nerven: +4
    - kinder_gesundheit: +3
```

Money against nerves, with a joke in the detail:

```yaml
id: turnbeutel_verschollen
image: flohmarkt.svg
title: "Der dritte Turnbeutel"
description: "Der Turnbeutel ist weg. Wieder. Die Fundkiste der Schule ist einen Meter tief und riecht nach März. Morgen ist Sport."
left:
  label: "In die Fundkiste greifen"
  effects:
    - eltern_nerven: -7
    - geld: +6
right:
  label: "Einfach neue Schuhe kaufen"
  effects:
    - geld: -8
    - eltern_nerven: +5
    - kinder_glueck: +3
```

## Stories

Use a story when a decision should come back to haunt the player. A story is one file, `games/eltern_simulator/stories/<id>.yaml`, registered under `load.stories`. It holds all of its cards; never put them in `cards/` too.

```yaml
id: wackelzahn
title: "Der Wackelzahn"
description: "Ein Zahn, eine Zahnfee und ein Problem mit dem Kleingeld."
trigger:
  after_cards: 6
trigger_cards:
  - id: wackelzahn_haengt
    image: zahn.svg
    title: "Er hängt am seidenen Faden"
    description: "Der Zahn wackelt seit Tagen. Ihr Kind steht mit Zahnseide und Türklinke vor Ihnen. 'Hab ich im Internet gesehen.'"
    left:
      label: "Na gut, auf drei!"
      effects:
        - kinder_glueck: +7
        - eltern_nerven: -7
      accept_story: wackelzahn
    right:
      label: "Der fällt von allein raus"
      effects:
        - kinder_glueck: -6
        - eltern_nerven: +5
      reject_story: wackelzahn
story_cards:
  - id: zahnfee_kein_kleingeld
    image: geld.svg
    title: "Die Zahnfee ist blank"
    description: "23:15 Uhr. Der Zahn liegt unterm Kissen, im Portemonnaie liegt nur ein Fünfziger. Der nächste Automat ist zwei Kilometer entfernt."
    left:
      label: "Die Fee ist heute großzügig"
      effects:
        - geld: -15
        - kinder_glueck: +7
    right:
      label: "Schuldschein mit Glitzer"
      effects:
        - eltern_nerven: -5
        - kinder_glueck: -5
        - geld: +6
    probability: 0.9
    mix_in_next: 6
```

- **Title and description:** `title` is shown as a badge on every card of the story, so keep it under 25 characters. `description` is a note for authors and never shown.
- **Trigger card:** is mixed into the next few cards once `after_cards` cards have been played, and appears once. One side must have `accept_story`, the other `reject_story`, both naming the story's `id`. Players don't know it starts a story, so it must read like any other card.
- **Story cards:** appear only after acceptance, at most once each. `probability` (0-1) is the chance that a card is used; `mix_in_next` says within how many cards it appears.
- Their **order is random**, so each must make sense alone and in any order. For a strict sequence, replace `trigger_cards` and `story_cards` with a `cards` list and an `insert_window`. Such a story starts by itself, without being accepted.
- `requires_story_completed: [other_story]` under `trigger` waits until another story is over. A rejected story counts as over, so don't assume its events happened.
- Two to four story cards are plenty. Use `after_cards` 1-15: random play lasts about 30 cards.

A single card can also set `follow_up: <card_id>` on one side to make that card come next. The target must be a loaded card, and it will also turn up on its own if it is in `cards/`.

## Balance targets

`npm run simulate` plays the whole game many times. After your additions:

- Random play lasts a median of 25-35 cards, careful play 70-90
- Every ending occurs, and none in more than about 40% of runs
- The mean effect per choice stays within ±3 for every power, ideally closer to 0 than before

If a power drifts, adjust your new cards and not the existing ones.

## Final check

Reject or rewrite a card if any answer is no:

- [ ] Would two good parents choose differently?
- [ ] Is there one detail nobody else would have thought of?
- [ ] Can you guess the effects from the labels?
- [ ] Does it work as the 2nd card and as the 60th?
- [ ] Does it differ from every existing card in situation, not only in wording?
- [ ] Read aloud, does it sound like a person talking?
- [ ] Does `npm run cards -- eltern_simulator <id>` report "All good"?

## Building a different game

Create `games/<name>/` with its own `game.yaml`, `cards/`, `stories/` and `assets/images/`, and open it with `?game=<name>`. Use `games/eltern_simulator/game.yaml` as the template: it defines powers with labels, icons and endings, escalation, damping, the weekly routine, language (`lang: de` or `en`) and the file lists. The format, story and dilemma rules above apply to every game; the powers, voice, topics and images belong to the Eltern Simulator.
