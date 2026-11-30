# Baseline: injury risk demo

An interactive demo of an injury risk report for a professional women's basketball squad.

**Every athlete, week, injury and statistic in this demo is computer-generated. No real player or team data is included.**

## What is in it

- **Today**: a short daily report with high-risk alerts, key alerts for playing-time jumps and drops in production, and athletes recovering on track. Each card opens that athlete's own report.
- **In-depth report**: the squad placed on a risk line, with week-on-week change, and each athlete's score explained stage by stage with key indicators, tailored options, on-court numbers, a season trend and controls to test a plan for the week.
- **Try it**: build any athlete and week and watch the score respond.
- **Back-test**: how the score performed across three simulated seasons.
- **Method**: every factor, its points, and the limits of the approach.

## Files

- `index.html`: the whole site in one file. This is what GitHub Pages serves.
- `src/`: the source it is built from (`template.html`, `model.js`, `ui.js`).
- `build.py`: rebuilds `index.html` from `src/`.

The risk score is decision support for clinicians. It ranks risk and does not predict individual injuries.
