---
name: "quicklee-video"
description: "Use when planning, building or revising a video for Quicklee: launch films, seasonal films, reels, feature stories. Covers the hook, script, voice timing, visuals, brand look, sound, rendering and checks. Not for the captions (use quicklee-captions)."
---

# Quicklee videos

Short films, about 15 to 30 seconds, built in code. Work in this order.

## 1. Before building

- If the user gave a reference video, study it frame by frame first: pacing, how often the picture changes, how text behaves, how it cuts. Match its energy. Don't copy its footage, characters or words.
- Look at what was already made in `launch-film/`. **Every film needs a new idea, new visuals and a new script.** Reused scenes were rejected.
- Write one sentence: who is in it, what goes wrong, how it turns.
- Show the user the hook and script when the idea is new. If they already said "send it when it's done", go ahead and build.

## 2. Story and hook

- The first 2 seconds hold a problem, a number or something odd. No logo intro, no slow fade in.
- Follow one situation a freelancer or agency owner has lived through. People, messages and objects tell it; screens support it.
- Something new happens at least every 2 seconds. Cut a line before speeding up the voice.
- Quicklee enters as the turn in the story, not as a feature list. Name one or two things it does.
- End on a punchline or a clean last line, then the end card.
- Use only true product facts: the "Facts about Quicklee" list in the `quicklee-captions` skill, checked against `client/CLAUDE.md`. Made-up people must read as fiction.

## 3. Voice and timing

- Record or generate the voice first. Natural, quick and conversational; a slow announcer voice was rejected.
- Check the credits left on the voice service before generating. Don't upgrade or buy anything without asking.
- Get the start time of each word (forced alignment or speech recognition) and save it in one cues file. Every cut, number and highlight takes its time from that file, never a guess.
- One idea and one camera move per phrase. Two moves at once read as lag.

## 4. Look

- Colours: Spark `#E2FF7A`, Mint `#7CF5B0`, Emerald `#0E9F6E`, Forest `#0B1A12`, Ink `#06140C`. The brand's world is a bright blue sky over a green meadow with purple grass and flowers (`client/public/landing/meadow`). Seasonal films may add their own colours.
- Font: Geist only. The wordmark is always the official pixel drawing, never typed.
- Lee is a pixel squirrel (`client/BRAND.md`). Keep his shape, gaze and question-mark tail. Build him from cubes for 3D. Don't let an image model redraw him.
- Choose objects and real footage over flat cards and floating interface panels. Use light with real shadows and depth. If it could be any startup's video, change it.
- One idea on screen at a time. Text large enough for a phone, inside safe margins.
- Numbers roll or change with a reason on screen. Never a bare number on an empty background.
- If a real person appears: use footage the user has rights to, and never alter their face or hair, or make them seem to say or do something they didn't.
- End card: the lockup and `quicklee.pro`, held about 2 seconds. Copy the lockup from `launch-film/christmas-2`, where the wordmark was raised to line up with Lee.

## 5. Movement

- A small set of transitions, each with a reason: hard cut, push, whip, match cut. Most changes are hard cuts.
- Things start fast and settle softly. Nothing floats without a reason.
- Moving in or out of a screen must be one continuous path. Compare the frames on each side: position, size and brightness must meet. A small jump there was noticed straight away.
- Add motion blur to fast moves by averaging sub-frames.

## 6. Sound

- The voice comes first and is always clear. Music sits about 6 dB or more under it and rises in the gaps.
- Use real recordings or high-quality generated effects. Thin synthesised beeps and whooshes were rejected.
- Few effects: one for each thing that visibly happens, on the exact frame.
- Music must be licensed for business use, or made for the film. Never use a commercial song, or its instrumental pulled out with a stem separator.
- Master to about -14 LUFS, true peak at or under -1.5 dBTP. Measure the final encoded file.

## 7. Render

- Draw every frame from its frame number, so any frame can be redone alone.
- Test with low-quality stills of each scene before the full render.
- Render long films in parts and join them. For a revision, redo only the changed parts, then check the joins.
- Master: 1920×1080, 60 fps, H.264, yuv420p. Offer 1080×1920 for Reels and rebuild the framing; never just crop the wide version.

## 8. Check before sending

- Look at a contact sheet of the whole film, then full-size stills of the busiest moments. Look for cut-off text, overlaps, wrong spelling and misaligned logos.
- Compare neighbouring frames for jumps, repeated frames and flashes.
- Confirm frame count, length, loudness and peak on the final file.
- Run speech recognition on the final mix: the words must come through over the music.
- You can't hear audio. Say so, and give the seconds worth listening to.

## 9. Deliver

- Send the video file itself, as soon as it is done, with a plain file name.
- Say in a few lines: what happens in it, what was checked, what to listen for. After a revision, say which seconds changed.
- Save the source in its own folder in `launch-film/` with a short README. PNGs there are ignored by git, so add them with `git add -f`.
- Offer captions with `quicklee-captions`.
