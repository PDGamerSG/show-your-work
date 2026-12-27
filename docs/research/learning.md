# How Dumroo could use this, and which feature would prove it

Written 28 Dec 2026, about 01:00 IST. **V** = I opened the source. **S** = secondary (search excerpt or abstract). **I** = my inference.
All school scores here are made up. Market numbers are development period only. Nothing after 2016-12-30 was computed or viewed. The repository was not changed.

**How I read dumroo.ai.** The live site now answers automated requests with a 403, so I did not work around it. I read copies an earlier session saved at about 21:40 IST on 27 Dec, when the site was still serving them. "V, saved copy" means the text came from that file. The hackathon page's own script was not in the saved set.

## 0. The answer

1. **The match is Analytics AI, and Dumroo has already written the brief.** A post dated 17 Dec 2026 is titled "Is the Program We Paid For Working?". It says that "We cannot tell yet" is a valid finding. Our page already says "Can't tell".
2. **Add one thing for Dumroo: a worked school example under "For classrooms".** Six made-up schools, one programme, our own evidence functions, one honest sentence. The core is 33 non-blank lines of Python.
3. **Fix two faults first.** The right answer is curve E on Trend, Carry and Value. And Storm's "Better than luck" depends on a choice in the fake test: corrected p is 0.015 as reported, 0.052 if every possible shift is allowed.

## 1. Findings

### Dumroo

| Fact | Source |
|---|---|
| Analytics AI: district leaders ask in plain English and see whether pupils in a programme grew more than pupils outside it. | V, saved copy: dumroo.ai/blog-post/evaluate-school-program-effectiveness (17 Dec 2026) |
| That post says to build a comparison group with similar starting points, compare growth, and state limits. It warns that small groups swing sharply and that volunteers differ. | Same |
| The leaders' page promises to help districts see whether programmes make a difference, and lists "Is this program improving outcomes?" as a board question. | V, saved copy: site bundle |
| An example the post itself marks as illustrative: six middle schools, one new maths programme, fall to winter. Two schools rise more slowly. The board slide says the programme "is working in four of six schools" and asks for coaching money for two. | V, saved copy: dumroo.ai/blog-post/ai-school-board-reporting-superintendents (26 Oct 2026) |
| Another post tells principals not to base large decisions on small groups. | V, saved copy: dumroo.ai/blog-post/midyear-benchmark-data-principals (16 Dec 2026) |
| Insight Studio groups pupils by performance signals and saves sessions "to track efficacy over time". | V, saved copy: dumroo.ai/products/insight-studio |
| In the saved main bundle I found no "margin of error", "confidence interval", "p-value", "by chance", "sample size" or "control group". This covers public marketing text only. The product may well do this. | V, text search |
| Personalize, Homework Help, Content, Rooboo and Parent Genie are described as learning paths, step-by-step help, lesson material, a chat companion and family progress views. None makes a public "it worked" claim our test could check. | V, saved copy; last sentence I |
| Stack in a removed job advert: TypeScript, Python or Node; PostgreSQL, MongoDB or Redis; LLMs; data pipelines. | V: https://builtin.com/job/junior-midlevel-ai-ml-developer-dumroo-ai-ai-ecosystem-education/9341103 |
| Applicants' public repositories describe a past assignment: plain-English questions over pupil data, limited by the asker's role. | V: https://github.com/AnanyaHegde20/dumroo-ai-developer, https://github.com/D-Suyal/DataQuery |
| One public repository is named dumrooai-insight-studio: four files, HTML, CSS and script. I cannot confirm it is official. | V: https://github.com/dumrooai-dot/dumrooai-insight-studio |
| Videos embedded on the site: a podcast on educators' challenges, a live clip from ASU+GSV 2025, and a Rooboo demo. I read titles only. | V, titles |
| Hackathon: top 10 get an internship opportunity. Submit a public GitHub link, a demo video, one page and a resume. A live link is optional. | V, saved announcement channel |

**Not found:** an Analytics AI demo I could watch, the Play Store text (the page came back cut short), any independent review, any published method for its programme comparison.

### Schools have this problem

- The median US elementary school had 69 pupils per grade. In the smallest fifth of North Carolina schools, 56% of the variation in average gains was noise or one-off causes. The smallest schools were 23 times more likely than the largest to win a "top 25" award. V: https://sites.dartmouth.edu/dstaiger/files/2019/06/KaneStaiger-JEP2002.pdf
- The US evidence clearing house will not accept a comparison with one teacher, class or school on a side, because the programme and the unit cannot be separated. It also rejects before-and-after studies with no comparison group. V: https://ies.ed.gov/ncee/wwc/Docs/referenceresources/Final_WWC-HandbookVer5.0-0-508.pdf
- This is not a new idea. The US government paid for the free Rapid Cycle Evaluation Coach, now the Evidence to Insights Coach. S: https://www.mathematica.org/projects/evidence-to-insights-coach. Instructure sells LearnPlatform's IMPACT reports. V: https://www.instructure.com/learnplatform/rce-guidance (the page gives no statistical method). **Say "a small version of a known idea".**
- A few lines of guidance under a report can matter. In one dissertation with 211 educators, a footer raised accuracy about threefold. V: https://ascd.org/el/articles/how-report-design-makes-or-breaks-data-use. The author is describing her own study.

### How others teach chance and money

| Who | What they do | What to copy |
|---|---|---|
| Illustrative Mathematics | Two groups of six, all 924 regroupings listed, then a 1,000-shuffle study. V: https://im.kendallhunt.com/HS/students/3/7/14/index.html | Small groups first, every arrangement |
| StatKey | Upload two groups, shuffle, see the dot plot. V: https://www.lock5stat.com/StatKey/randomization_1_quant_1_cat/randomization_1_quant_1_cat.html | Do not rebuild it. Link to it. |
| Rossman/Chance | Two-means and multiple-group shuffle applets. V: https://www.rossmanchance.com/applets/index2021.html | Same |
| CODAP | A Scrambler plugin shuffles a column. V, forum thread: https://codap.concord.org/?p=5896 | Same |
| Seeing Theory | Estimation, intervals, bootstrap. No shuffle test on the page I read. V: https://seeing-theory.brown.edu/frequentist-inference/index.html | One idea per screen |
| Next Gen Personal Finance | Class guesses coin flips until one "best investor" is left. V: https://www.ngpf.org/investment-game-whos-the-best-investor | The closest cousin to our lesson. Good opener. |
| Zerodha Varsity | The author says no trading system is complete without a backtest, and that he left it out because he does not program. V: https://zerodha.com/varsity/chapter/what-to-expect/ | Shows the gap we fill |
| Stock Market Game | See first-round docs/research/product.md. Its page would not open today. | No profit ranking |
| Brilliant | A 5% threshold taught through a magician story. S: https://brilliant.org/practice/into-mystic/ | Story first |
| Desmos, GeoGebra, StatCrunch, Khan Academy | I found related material but could not open a matching shuffle lesson. | No claim |

### Guess before you see

- Physics demonstrations: fully correct explanations were 22% with no demo, 24% when students watched, 30% when they predicted first, 32% with discussion as well. V, slides: https://materials.physics.swarthmore.edu/wp-content/uploads/2012/07/BCCEAug06final.pdf. The gain is real and modest.
- People who predicted data before seeing it recalled it better. V, partly read: https://mucollective.northwestern.edu/files/2017-ExplainingTheGap-CHI.pdf
- Lineups are already used in class. Students choose alone for about a minute, then argue in groups of three or four. V: https://arxiv.org/pdf/2006.11345
- Doubt: a randomisation course raised retention in some studies, but students were not randomly placed in it. S, search summary. Case and Jacobbe (2018) document students' difficulties with this approach. S, cited in https://par.nsf.gov/servlets/purl/10545498

---

## 2. Question 1: "test it against fakes" on class scores

### Exact recipe

**Inputs:** one row per pupil: `growth` (winter minus fall), `joined` (in the programme or not), `unit` (the thing that was chosen: pupil, class or school).

**Real number:** average growth of those who joined, minus average growth of those who did not.

**A fake:** keep every score. Move the label "joined" to other units, the same number of units each time. If classes were chosen, move whole classes. Try every arrangement when there are 1,000 or fewer, otherwise 999 at random.

**Rank:** `p = (1 + fakes at least as good) / (1 + fakes)`. This is our `fake_rank`, unchanged. Use `holm` when several schools are checked.

**Output sentence:** "Can't tell. Pupils in the programme grew 3.9 points more. That beat 65 of 69 fake programmes (p = 0.071)."

**Why the fake differs from the trading one:** a market factor is one long series, so we shift its dates. A programme is a choice of who took part, so we shift who took part. Same question, different fake. Do not shift school data in time.

### Core code

```python
def fake_gaps(gain, joined, unit, rng, count=999):
    names, where = np.unique(unit, return_inverse=True)
    real = np.array([joined[where == u].all() for u in range(len(names))])
    if (joined != real[where]).any():
        raise ValueError("Some units are mixed. Shuffle pupils inside them instead.")
    k = int(real.sum())
    if comb(len(names), k) <= count + 1:
        picks = [np.isin(np.arange(len(names)), c) for c in combinations(range(len(names)), k)]
        picks = [p for p in picks if (p != real).any()]
    else:
        picks = [rng.permutation(real) for _ in range(count)]
    return np.array([gap(gain, p[where]) for p in picks])
```

The whole module, with the sentence and the refusals, is 33 non-blank lines. It imports `fake_rank` and `verdict` as they are. One answer on 600 pupils takes 7 ms.
File: a temporary folder

### Dumroo's six-school story, replayed with made-up scores

69 pupils a school, pupil growth spread 10 points, average growth 6.

| World | School averages | What our test says about the two lowest |
|---|---|---|
| All six schools truly identical | 5.2, 7.0, 7.1, 6.5, 5.3, 8.0 | 1.6 and 1.4 points behind. After six looks p = 0.64 and 0.68. **Can't tell.** |
| Schools 2 and 5 truly 5 points slower | 5.2, 2.0, 7.1, 6.5, 0.3, 8.0 | School 5: p = 0.01, more than luck. School 2: just misses. **Can't tell.** |

- With six identical schools, best and worst still differ by 3.0 points on average. One time in 20 the gap passes 4.8.
- The first world looks like "working in four of six schools". It is luck.
- The second world is a warning about us. A school that really is behind can still get "Can't tell".
- **The bigger point:** if all six schools took the programme, nobody went without. No test on these scores can say the programme worked. The right output is: "Can't tell. Nobody went without the programme, so there is nothing to compare."

### Where it breaks

| Trap | Size in simulation | Guard |
|---|---|---|
| Shuffling pupils when classes were chosen | No true effect, 8 classes of 30. Called "Better than luck" 14% of the time if classes account for 5% of the spread, 20% at 10%, 27% at 20%. Shuffling classes gives 4%. | `unit` is a required input |
| One class on each side | False alarm 13% to 28%, and no fix exists | Refuse |
| Two classes against two | Only 6 arrangements. Best possible p is 0.167. | Refuse |
| Three schools against three | Only 20 arrangements. Best possible p is exactly 0.05. | Warn |
| Programme given to weak scorers | No true effect, yet weak scorers bounce back. Called "Better than luck" 85% of the time, average false gain 3.3 points. Comparing only within bands of similar fall scores gives 4%. | Band by starting score |
| A real but small effect | 0.2 of a standard deviation, 30 a side: found 17% of the time, and called "No better than luck" 20% of the time | In schools use two words only: "More than luck" and "Can't tell" |
| Choosing the school, grade or month after looking | Not simulated | Write the question down first. Use `holm`. |
| Volunteers | Shuffling cannot fix it | Say "went with", not "caused" |

**Verdict: build as a small worked example.** Not as a product, and with no upload box.

---

## 3. Question 2: is the Lineup a fair visual test?

| Point | Published protocol | Our page | Verdict |
|---|---|---|---|
| Panels | About 20, so a lone right pick gives p = 0.05. Fewer panels are used for brevity. V: https://friendly.github.io/6135/papers/Buja-etal-2009.pdf and https://vita.had.co.nz/papers/inference-infovis.pdf | 6 | Fine as a warm-up. A right pick is only p = 1/6. The page already says one guess proves nothing. |
| Question | "Which is most different?" | "Which is real?" | People will pick the best-looking curve. On Carry the real one ends lowest. Do not turn guesses into a p-value. |
| Position | Random, unknown to the viewer | **E, E, E, F, A** | **Broken.** See below. |
| Fakes | Drawn from a stated no-effect model | Dates shifted by 252 days or more, chosen before results | Good idea, but fakes overlap. See below. |
| Viewer | Has not seen the real plot, answers once | First guess is locked. Reloading resets it. | Fine |
| Several people | Count right picks with a binomial. If all see the same picture, their picks are linked, so the bar is higher. V, code: https://github.com/cran/nullabor/blob/master/R/pvalues.r | Not done | Do not add a crowd p-value |

Both papers print the combined p-value as P(X ≤ k). It must be P(X ≥ k), as the authors' own software computes it.

**How many of 30 must be right, six panels, all seeing the same picture?** 12. The simple binomial says 10, and that rule would give false alarms 11% of the time.

A recent critique says a standard lineup always contains a real plot, so it cannot measure how often people see things that are not there. V, partly read: https://mucollective.northwestern.edu/files/2024-visual_lineups.pdf

### Fault A: the answer is E three times running

`_lineups` draws positions from the fixed seed. The draw does not depend on the data. I reproduced E, E, E, F, A from the seed alone. **The final period would have the same answers**, so anyone who has seen the development page knows them.
Fix: shuffle the six panels in the browser on each visit. Keep the fixed seed for which fakes are shown. About 20 minutes.

### Fault B: some fakes are near copies

The five shown shifts are 1065, 1867, 1913, 2427 and 1394 days. Two are only 46 days apart. On Carry, panels C and F move together with correlation 0.96. On Value it is 0.87. The real Carry curve then stands out as the odd one.
Evenly spaced shifts, chosen by rule, cut the highest correlation to 0.76 (Carry) and 0.56 (Value). The real Carry curve is then no longer the most different.

### Fault C: "999 fakes" sounds like 999 separate chances

Neighbouring shifts give nearly the same result. A rough count of separate fakes: Carry 3, Value 15, Storm 29, Trend 35, Crowd 41. This is an autocorrelation estimate, not an exact number.
Overlap alone does not break a rank test. Skipping the near shifts can. So I ran **every** possible shift for all five factors, about 80 seconds on 8 workers.

| Factor | Report: corrected p | Every shift: raw p | Every shift: corrected p |
|---|---|---|---|
| Trend | 0.856 | 0.286 | 1.000 |
| Carry | 1.000 | 0.727 | 1.000 |
| Value | 1.000 | 0.579 | 1.000 |
| **Storm** | **0.015** | **0.0104** | **0.052** |
| Crowd | 1.000 | 0.320 | 1.000 |

- Storm goes from "Better than luck" to just missing the line.
- Why: moving Storm's votes about 33 to 64 days **earlier** often does as well or better. Those fakes peek at the future, so leaving them out is defensible. The choice still decides the verdict.
- I also put the report's own rule on trial, treating every shift in turn as "the real one". For Storm the 1% level gave 1.8% false alarms. The corrected p on that basis is 0.050.
- **Do not swap rules now to get a preferred answer.** Keep the written rule. Print the second number beside it. Add this check to the pre-registration before the freeze.
- Time-shift tests assume one series behaves the same way throughout. V: https://arxiv.org/pdf/2012.06862. Twelve years with one 2008 is a weak fit for that.

### Fault D: the picture can flatter

Trend's real curve finishes top of our six. It beat only 786 of 999 fakes. With five random fakes it would finish top 30% of the time. Storm would 99% of the time.

### One sentence for a statistician

> "The six panels are only a warm-up, since a right guess is p = 1/6; the verdict comes from ranking the real factor among its time-shifted fakes with Holm's correction, and because those fakes overlap we also ran every possible shift, where Storm slips from 0.015 to 0.052."

---

## 4. Question 3: a 20-minute lesson for tomorrow

**Title:** Lucky, or real? **Ages:** 15 to 18. **Not tested with students.**

### Standards

| Place | Standard | Fit |
|---|---|---|
| US | HSS-IC.A.2: decide if a model fits results, for example by simulation | Lineup and fakes. Strong. |
| US | HSS-IC.B.5: use data from a randomised experiment, and simulation, to judge a difference | **Card part only.** The Lineup is not a randomised experiment. |
| US | HSS-IC.B.6: evaluate reports based on data | Exit question |
| India, CBSE Class 12 Applied Mathematics (241), Unit 5.2 | Interpret statistical significance, conceptually. The notes ask for sampling distributions through simulation and graphs. | Strong |
| India, same course, Unit 5.3 | Null and alternate hypotheses | Good. The syllabus test is a one-group t-test, so this is a lead-in. |
| India, CBSE Class 9 Mathematics, Unit VI, C-6.2 | Understand randomness, and use simulation to model random experiments | Card part |

Sources, all V: https://learning.ccsso.org/wp-content/uploads/2022/11/ADA-Compliant-Math-Standards.pdf, https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart2/Applied_Mathematics_SecP2_2026-27.pdf, https://cbseacademic.nic.in/web_material/CurriculumMain27/SecPart1/Maths_SecP1IX_2026-27.pdf

### Plan

| Minutes | Teacher does | Students do |
|---|---|---|
| 0-2 | "One curve used real information. Five used it on the wrong days." Show Trend. | Listen |
| 2-4 | No talking | Write a letter and one reason |
| 4-6 | Count hands for A to F | See that the class disagrees |
| 6-8 | "The real one faces 999 fakes. How many will it beat?" | Write a number **before** seeing |
| 8-10 | Reveal: 786. "Is that enough?" | Argue in pairs |
| 10-15 | Ten cards. New method: 16, 19, 14, 18, 15. Old method: 11, 13, 17, 10, 12. Say pupils were assigned by coin toss. The gap is 3.8. | Pairs shuffle, deal five and five, work out the new gap, call it out |
| 15-17 | Mark the gaps on the board. Then give the full count: 7 of all 252 deals are 3.8 or more. | Decide: lucky or real? |
| 17-20 | Exit question: "Every school used the new app. Scores rose 6 points. What can you say?" | Write one sentence. Good answer: we can't tell, because nobody went without it. |

**Materials:** projector, ten cards per pair. A printed sheet works without internet.
**Likely wrong turns:** "I picked right, so I have skill." "7 in 252 is the chance the method is useless." "Can't tell means it doesn't work." Answer each one out loud.

**What the page needs, in order:** shuffled panel positions; a print view with the six curves and the ten numbers; the exit question. A hand-count box is optional and must not print a p-value. About 1.5 hours without it.

---

## 5. Question 4: what would make Dumroo remember this

| Rank | Option | Hours | Honest view |
|---|---|---|---|
| 1 | Put Storm's fragile result in the open, first | 1 | Nothing to do with schools. It shows the trait their own post asks for: saying "we cannot tell yet". |
| 2 | Six-school example beside the trading one, same functions | 2 | Direct link to Analytics AI. Must say "made-up" and "known idea". |
| 3 | One line in the one-pager: "Your 17 Dec post says 'We cannot tell yet' is a valid finding. This project is built around that sentence." | 0.1 | True and checkable. Say it once. More would be flattery. |
| 4 | Live-call change: swap the unit from pupils to classes and watch a "win" vanish | 0.5 | Strong for the 15-minute call. Rehearse it. |
| 5 | The printable lesson | 1.5 | Useful to a teacher. Judges may not score it. |
| 6 | Plain-English question box over school data | 6+ | Copies their product, badly. No. |

**Forced links to avoid:** "trading teaches children money"; "our factors are like learning signals"; any claim about Personalize, Rooboo, Homework or Parent Genie; Dumroo's logo or colours; criticising their illustrative example in public. Their posts already list most of these limits. Say "this could sit under that answer", not "you got this wrong".

---

## 6. Feature table

| # | Feature | User sees | Who does this | Inputs, formula, output | File | Rubric and why | Hours | Test | Best argument against |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Shuffle the panels | The answer is not always E | Lineup protocol (Buja 2009) | Random order per visit, `real_index` mapped | `web/src/components/lineup.tsx` | Demo. A judge trying three tabs will notice. | 0.3 | Over 600 orders, each place is real about 1 in 6 | Two visitors see different letters |
| 2 | Every-shift check | "With every possible shift, Storm's p is 0.052, not 0.015" | Shift tests (Harris 2020, which is not circular) | All T shifts, `p = share of lifts at least as big as the real one`, then `holm` | `evidence.py`, `export.py`, `factors.tsx` | Backtest quality. We test our own test. | 1.5 | Pure-noise factor passes 5% about 5% of the time | Includes shifts that peek ahead. Two numbers can confuse. |
| 3 | Same test, school question | Six made-up schools and a sentence that says "Can't tell" | IES Coach; LearnPlatform | Section 2 | new `classroom.py`, `classrooms.tsx` | Demo and code quality: evidence functions reused unchanged | 2 | No-effect worlds pass about 5%. One class a side refuses. | Off the trading brief. Known idea. |
| 4 | Spaced fakes | Five clearly different fakes | Standard care in null plots (I) | One shift from each fifth of the legal range | `evidence.py` | Backtest quality | 0.5 | All shown shifts at least 100 days apart | Changes a published picture. Must be logged. |
| 5 | "Finishes top" line | "With five other fakes, Trend would finish top 30 times in 100" | None found (I) | product of (b - i)/(999 - i) for i = 0 to 4, b = fakes beaten | `lineup.tsx` | Explanation | 0.3 | Match a direct draw | One more number |
| 6 | Printable lesson | One sheet | Loy 2020; Illustrative Mathematics | Section 4 | `classrooms.tsx`, print CSS | Demo | 1.5 | Fits one A4 page | Unscored, untested |

**Order:** 1, 2, 4 before the freeze, then 3 and 5. Item 6 only if time is left. No trade changes in any of them.

### Prototype verdicts

1. **School example: build**, small, two verdict words, no upload.
2. **Lineup repair: build now.** Positions and near-copies are real faults.
3. **Every-shift check: build as a second number.** Do not replace the written rule.
4. **Class vote with a p-value: drop.** The simple formula is wrong for a shared picture, and the correct one needs a paragraph to explain.

### If only one feature

**The every-shift check.** Shuffling the panels is a bug fix and should happen anyway. This check goes to backtest quality (25 points), concerns the only factor we call a success, and gives the strongest line in the demo: "We tested our own test, and our best result became a maybe." If the question is only "what is for Dumroo?", it is the six-school example.

## 7. Do not build

- An upload box for class scores. It invites real pupil data and wrong units.
- A chatbot or plain-English query box.
- A crowd-vote p-value, leaderboard or streak.
- A 20-panel lineup on the main page. Too small on a phone, and the verdict does not need it.
- A general shuffle tool. StatKey, CODAP and Rossman/Chance exist and are free.
- Any "this programme works" output.

## 8. Mistakes found

1. **Answer positions are E, E, E, F, A**, fixed by the seed and shared with the final period.
2. **Storm's verdict is fragile.** The report and page say "luck is a poor explanation". That is too strong for 0.015 against 0.052.
3. **Two shown fakes are near copies**, 46 days apart.
4. **"999 fakes" hides overlap.** Add: "Many of these fakes overlap, so they are not 999 separate tries."
5. **"No better than luck" claims too much** for small samples. On the page, say "We see no sign that its timing helped."
6. **Classrooms, step 5** says the question is the same for a new teaching method. It is not, if one teacher used it or everyone did. Change it to: "Try it with a new teaching method. First ask: who went without it, and who chose?"
7. **Classrooms, step 2:** "about 5 of 30" is right on average. Because all see one picture, 10 right is weaker evidence than the simple sum suggests.
8. **docs/research/product.md** ties the lesson to HSS-IC.B.5. That fits the card shuffle, not the Lineup. Use HSS-IC.A.2 for the Lineup.
9. **docs/research/product.md** says it found no public link between Dumroo and India. A job listing excerpt says it hires remotely in India (S: https://builtin.com/job/junior-midlevel-full-stack-developer-dumroo-ai-ai-ecosystem-education/9341083), and the hackathon runs on IST.

## 9. What I could not settle

- Whether Dumroo's product already reports uncertainty. I saw public text only.
- Whether the lesson works. Nobody has tried it.
- The true share of growth spread that comes from classes in any real district. I used 5%, 10% and 20%.
- Whether 0.015 or 0.052 is "right" for Storm. Each answers a slightly different question. Both belong on the page.

Prototype folder: a temporary folder
