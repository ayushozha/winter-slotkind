# Slotkind

[Open the prototype](https://winterlabs.srv1165436.hstgr.cloud/slotkind/) · [One-page proposal](proposal.pdf) · [Watch the 56-second walkthrough](https://winterlabs.srv1165436.hstgr.cloud/slotkind/watch.html) · [JustCodeIt Hackathon](https://unstop.com/hackathons/justcodeit-hackathon-justcode-1850966)

A teaching assistant has four 15-minute slots and six requests. Students can share a session if they agree to a group and ask about the same topic. One person needs a private slot. Slotkind finds a schedule and shows one concrete question to ask when somebody cannot fit.

This is an optional **Round 1 prototype** accompanying an idea proposal. One person can explore a sample hour or type a small queue into a local page. A shared request form, private replies and a publishable group schedule are proposed next steps.

## Try the sample hour

1. The sample seats #101 and #104 together for Recursion at 2:00. #103 and #106 take Graphs at 2:15. #102 gets a private Sorting session at 2:30, so #105 needs the remaining slot at 2:45.
2. Clear the **2:15** check for **#106**. Five requests fit. The plan asks whether #106 could also attend at 2:15. Select **Review change** and dismiss it. Nothing changes.
3. Reopen the proposed change. For this fictional sample, choose **Time confirmed**. All six fit again. With real requests, ask first. Slotkind never contacts anyone.
4. Select **Add request**, enter **Recursion** and choose **2:00 PM**. Three people can share that topic, so the seventh request fits. **Undo** reverses edits.
5. Select **Save plan**. By default the text download contains request numbers and times. Include group topics to add subject labels for nonprivate slots. Private topics stay off the download.

Use **New hour** to try a different start and a limit of one, two or three seats per session. The default creates an empty queue. Keeping requests copies their relative time preferences into the new hour, so ask everyone about the new times before using the result. Choose **How to plan** to reload the sample.

## Run and test

Use Python 3.10 or newer from the repository root.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory projects/slotkind
```

Open [the local page](http://127.0.0.1:8080/) in an up-to-date browser supporting native dialogs and structuredClone. The app works without accounts, API keys, a build step or runtime dependencies.

Use Node.js 22 or newer for the solver tests.

```sh
node --test projects/slotkind/plan.test.mjs
```

To run the desktop and phone checks, install Python Playwright with its Chromium browser, then run these commands.

```sh
npm run build
python test/flows.py slotkind
```

The browser workflow exercises keyboard editing, undo, conflict review, private sessions, the file download, a midnight crossover, a new empty hour and long topics. The test data are fictional.

## How it chooses a plan

Each student is a numbered row. Four bits encode the times they can attend. The planner enumerates groups of one to three people who have a common topic and time. Private requests can form only a group of one. Topic matching ignores case, duplicate spaces and Unicode compatibility variants. It cannot infer that two differently phrased questions mean the same thing.

A dynamic program processes the four time slots in order. At each layer it retains the best partial plan for each set of seated requests. The final plan first maximizes the number seated. If several choices fit equally many, it prioritizes earlier requests. It then favors fewer occupied slots, a lower sum of appointment times and a consistent order within ties.

A second pass permits exactly one extra available time. It looks for a way to seat another request while keeping everyone already included. The app reruns the standard solver with that one time added and checks the result before suggesting it. The review shows how many existing assignments would move. The availability matrix changes only on explicit confirmation.

Tests compare the solver's result with an independent exhaustive assignment search on 180 small queues. This checks the scheduling criteria. It cannot establish whether the priority policy works fairly for a particular class. A teaching assistant should review the output.

## Limits and privacy

- One hour, four quarter-hour slots and at most ten requests. Times use the displayed local clock. There is no calendar integration.
- A lock reserves a solo session. The topic remains visible to the person viewing this screen. Avoid names and sensitive details. A request number can still identify someone to people who know the queue.
- Changes and the last 30 undo states stay in memory. Reloading restores the sample. Exported files remain on the device until removed.
- The app neither sends messages nor confirms bookings. Review each suggestion with the affected person.

## Credits

Ayush Ojha commissioned the proposal and demonstration. OpenAI Codex created the concept, planner, interface, tests, proposal and film composition. OpenAI ImageGen supplied an interface study. Motion Studio rendered the film with real browser captures and procedural effects. See [asset credits](ASSETS.md) and the [text walkthrough](TRANSCRIPT.md).
