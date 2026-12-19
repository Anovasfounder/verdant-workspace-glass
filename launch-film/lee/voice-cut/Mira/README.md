# Mira · Quicklee’s voice

Mira is the synthetic narrator for Quicklee. Lee is the product character and assistant. Mira speaks to the freelancer behind the screen.

## Direction

Start with one familiar problem. Sound curious and leave room for the listener to answer. Give the feature its own beat. Walk through a real action in the app, then land on one concrete result.

- Speak in a warm, conversational American English voice. Keep questions light and statements grounded.
- Say Quicklee like “quickly.” Give Lee and Deep two distinct beats. Use the standalone name take for consistency.
- Keep transitions quiet beneath the voice. Bring the music forward between thoughts. Let one sound confirm the action on screen.
- Use the client’s name and a specific detail when the demo supplies them. Say what the user still decides. In this film Lee flags an overdue invoice and the user chooses whom to contact.

## Reuse

Listen to Mira-Brand-Reel.wav for the voice without music. Mira-VO.wav contains the full timed narration of the film. Lee-Deep-Name.wav isolates the introduction.

The local generator uses the Kokoro 82M v1.0 quantized ONNX model, the weighted voice presets in voice.json and US English phonemization. No audio from the reference speaker is used. The voice is a synthetic blend and is not exclusive.

On this Mac, open Terminal in this folder and run the following. The setup script downloads the public model and dependencies if the local cache is missing. It uses Python 3.9 and Node.js. Text is synthesized locally.

```sh
bash setup.sh
python3 narrate.py brand.txt preview.wav
```

For a new script, use a separate plain text file with one short thought per line. Each line receives a pause. Spell out numbers and listen back to names. The film narration was edited from separate takes to match picture cues.

## Sample reads

**Follow-ups**  
Who needs a follow-up? A new lead? An unpaid invoice?

**Proposals**  
The proposal’s been opened three times. Still waiting on a signature?

**Project review**  
You’ve sent the latest design. Now your client can review it right where you shared it.
