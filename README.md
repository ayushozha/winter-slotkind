# Slotkind

Fit private questions and shared topics into one office hour. See which single availability change would let another student join.

[Open Slotkind](https://winterlabs.srv1165436.hstgr.cloud/slotkind/) · [Watch the 56-second film](https://winterlabs.srv1165436.hstgr.cloud/slotkind/watch.html) · [Read the project notes](projects/slotkind/README.md)

[![Slotkind film poster](projects/slotkind/poster.jpg)](https://winterlabs.srv1165436.hstgr.cloud/slotkind/watch.html)

Built for [JustCodeIt Hackathon](https://unstop.com/hackathons/justcodeit-hackathon-justcode-1850966). OpenAI Codex developed the project and tests at Ayush Ojha’s request. See the [full credits and limitations](projects/slotkind/README.md) for the methods, data and tools used.

## Run locally

Use Node.js 22 or newer and Python 3.12 from the repository root. The browser build uses Node's built-in modules.

```sh
npm test
npm run build
npm start
```

Open [the local app](http://127.0.0.1:8090/slotkind/). The server binds to loopback. The film streams from Winter Labs.

## Browser checks

In a Python virtual environment, run these commands after the build. The test starts its own server for desktop and mobile checks.

```sh
python -m pip install -r test/requirements.txt
python -m playwright install chromium
python test/flows.py slotkind
```

To test the hosted app and film playback, run `python test/flows.py slotkind --url https://winterlabs.srv1165436.hstgr.cloud --video`.

## Source and film

The [application source](projects/slotkind/) matches the [deployed project snapshot](https://github.com/ayushozha/winter-labs-2026/tree/6d59c5ad22a8490eae3e2682dff18a3dbb163e30/projects/slotkind/) byte for byte. The per-project build and test runner are adapted for this repository.

The [Motion Studio composition](https://github.com/ayushozha/winter-labs-2026/tree/6d59c5ad22a8490eae3e2682dff18a3dbb163e30/motion/slotkind) includes the creative brief and render checks. [Download the MP4](https://winterlabs.srv1165436.hstgr.cloud/films/slotkind.mp4). The film’s SHA-256 digest is `bfc9567bbab870f4e9cec3c4ace87f6d17e835be1438e34713c3bd743e195ed7`.
